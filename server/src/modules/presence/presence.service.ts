import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type WebSocket from 'ws';
import { RedisService } from '../../infrastructure/redis/redis.service';
import {
  buildServerEnvelope,
  EventDeduplicator,
  ServerEventType,
  WsEnvelope,
} from '../../infrastructure/websocket/ws-protocol';

export interface ActiveClientSession {
  guestId: string;
  displayName: string;
  socket: WebSocket;
  roomId: string | null;
  matchId: string | null;
  outboundSeq: number;
  dedup: EventDeduplicator;
  connectedAt: number;
}

interface DisconnectedGraceEntry {
  guestId: string;
  displayName: string;
  roomId: string | null;
  matchId: string | null;
  disconnectedAt: number;
  graceExpiresAt: number;
  missedEvents: WsEnvelope[];
  timer: NodeJS.Timeout;
}

const SESSION_REDIS_TTL_SEC = 60 * 30;
const MAX_MISSED_EVENTS = 100;

@Injectable()
export class PresenceService implements OnModuleDestroy {
  private readonly logger = new Logger(PresenceService.name);
  private readonly sessions = new Map<string, ActiveClientSession>();
  private readonly socketToGuest = new WeakMap<WebSocket, string>();
  private readonly roomSubscribers = new Map<string, Set<string>>();
  private readonly disconnectedGrace = new Map<string, DisconnectedGraceEntry>();

  constructor(private readonly redis: RedisService) {}

  async registerConnection(
    guestId: string,
    displayName: string,
    socket: WebSocket,
  ): Promise<{ session: ActiveClientSession; wasReconnecting: boolean }> {
    // Enforce single active connection ownership per guest
    const existing = this.sessions.get(guestId);
    if (existing && existing.socket !== socket) {
      this.logger.warn({
        event: 'SESSION_SUPERSEDED',
        playerId: guestId,
      });
      this.socketToGuest.delete(existing.socket);
      try {
        existing.socket.close(4002, 'SESSION_SUPERSEDED');
      } catch {
        // ignore close error on stale socket
      }
    }

    const grace = this.disconnectedGrace.get(guestId);
    const wasReconnecting = Boolean(grace);

    const session: ActiveClientSession = {
      guestId,
      displayName,
      socket,
      roomId: grace?.roomId ?? existing?.roomId ?? null,
      matchId: grace?.matchId ?? existing?.matchId ?? null,
      outboundSeq: existing?.outboundSeq ?? 0,
      dedup: new EventDeduplicator(256),
      connectedAt: Date.now(),
    };

    this.sessions.set(guestId, session);
    this.socketToGuest.set(socket, guestId);

    await this.redis.raw.set(
      this.sessionKey(guestId),
      JSON.stringify({
        guestId,
        displayName,
        status: 'ONLINE',
        roomId: session.roomId,
        matchId: session.matchId,
        connectedAt: session.connectedAt,
      }),
      'EX',
      SESSION_REDIS_TTL_SEC,
    );

    return { session, wasReconnecting };
  }

  getBySocket(socket: WebSocket): ActiveClientSession | null {
    const guestId = this.socketToGuest.get(socket);
    if (!guestId) return null;
    return this.sessions.get(guestId) ?? null;
  }

  getByGuestId(guestId: string): ActiveClientSession | null {
    return this.sessions.get(guestId) ?? null;
  }

  getAllOnline(): ActiveClientSession[] {
    return Array.from(this.sessions.values());
  }

  async subscribeRoom(guestId: string, roomId: string): Promise<void> {
    const session = this.sessions.get(guestId);
    if (!session) return;

    if (session.roomId && session.roomId !== roomId) {
      this.unsubscribeRoom(guestId, session.roomId);
    }

    session.roomId = roomId;
    let members = this.roomSubscribers.get(roomId);
    if (!members) {
      members = new Set<string>();
      this.roomSubscribers.set(roomId, members);
    }
    members.add(guestId);

    await this.redis.raw.set(
      this.sessionKey(guestId),
      JSON.stringify({
        guestId,
        displayName: session.displayName,
        status: 'ONLINE',
        roomId,
        matchId: session.matchId,
        connectedAt: session.connectedAt,
      }),
      'EX',
      SESSION_REDIS_TTL_SEC,
    );
  }

  unsubscribeRoom(guestId: string, roomId?: string | null): void {
    const session = this.sessions.get(guestId);
    const targetRoom = roomId ?? session?.roomId;
    if (!targetRoom) return;

    const members = this.roomSubscribers.get(targetRoom);
    if (members) {
      members.delete(guestId);
      if (members.size === 0) {
        this.roomSubscribers.delete(targetRoom);
      }
    }
    if (session && session.roomId === targetRoom) {
      session.roomId = null;
      session.matchId = null;
    }
  }

  bindMatch(guestId: string, matchId: string | null): void {
    const session = this.sessions.get(guestId);
    if (session) {
      session.matchId = matchId;
    }
  }

  getRoomMemberIds(roomId: string): string[] {
    return Array.from(this.roomSubscribers.get(roomId) ?? []);
  }

  sendToGuest<T extends Record<string, unknown> = Record<string, unknown>>(
    guestId: string,
    type: ServerEventType,
    payload: T,
    meta?: { roomId?: string; matchId?: string },
  ): WsEnvelope<T> | null {
    const session = this.sessions.get(guestId);
    if (session && session.socket.readyState === 1) {
      session.outboundSeq += 1;
      const env = buildServerEnvelope(type, session.outboundSeq, payload, {
        roomId: meta?.roomId ?? session.roomId ?? undefined,
        matchId: meta?.matchId ?? session.matchId ?? undefined,
      });
      try {
        session.socket.send(JSON.stringify(env));
      } catch (err) {
        this.logger.warn({
          event: 'WS_SEND_FAILED',
          playerId: guestId,
          type,
          err: err instanceof Error ? err.message : String(err),
        });
      }
      return env;
    }

    // If guest is currently within reconnect grace window, queue missed event
    const grace = this.disconnectedGrace.get(guestId);
    if (grace) {
      const env = buildServerEnvelope(type, 0, payload, {
        roomId: meta?.roomId ?? grace.roomId ?? undefined,
        matchId: meta?.matchId ?? grace.matchId ?? undefined,
      });
      grace.missedEvents.push(env);
      if (grace.missedEvents.length > MAX_MISSED_EVENTS) {
        grace.missedEvents.shift();
      }
      return env;
    }

    return null;
  }

  broadcastRoom<T extends Record<string, unknown> = Record<string, unknown>>(
    roomId: string,
    type: ServerEventType,
    payload: T,
    options?: { excludeGuestId?: string; matchId?: string },
  ): void {
    const members = this.roomSubscribers.get(roomId);
    if (!members) return;

    for (const guestId of members) {
      if (options?.excludeGuestId && guestId === options.excludeGuestId) {
        continue;
      }
      this.sendToGuest(guestId, type, payload, {
        roomId,
        matchId: options?.matchId,
      });
    }
  }

  async handleDisconnect(
    socket: WebSocket,
    gracePeriodMs: number,
    onGraceExpired: (entry: {
      guestId: string;
      roomId: string | null;
      matchId: string | null;
    }) => void | Promise<void>,
  ): Promise<{ guestId: string; roomId: string | null; matchId: string | null } | null> {
    const guestId = this.socketToGuest.get(socket);
    if (!guestId) return null;
    this.socketToGuest.delete(socket);

    const session = this.sessions.get(guestId);
    if (!session || session.socket !== socket) {
      return null;
    }

    this.sessions.delete(guestId);

    const { roomId, matchId, displayName } = session;
    const now = Date.now();

    if (roomId || matchId) {
      // Clear any previous grace timer for this guest
      const prev = this.disconnectedGrace.get(guestId);
      if (prev) {
        clearTimeout(prev.timer);
      }

      const timer = setTimeout(() => {
        this.disconnectedGrace.delete(guestId);
        this.unsubscribeRoom(guestId, roomId);
        void this.redis.raw.del(this.sessionKey(guestId));
        void onGraceExpired({ guestId, roomId, matchId });
      }, gracePeriodMs);
      timer.unref();

      this.disconnectedGrace.set(guestId, {
        guestId,
        displayName,
        roomId,
        matchId,
        disconnectedAt: now,
        graceExpiresAt: now + gracePeriodMs,
        missedEvents: [],
        timer,
      });

      await this.redis.raw.set(
        this.sessionKey(guestId),
        JSON.stringify({
          guestId,
          displayName,
          status: 'DISCONNECTED_GRACE',
          roomId,
          matchId,
          graceExpiresAt: now + gracePeriodMs,
        }),
        'EX',
        Math.ceil(gracePeriodMs / 1000) + 60,
      );
    } else {
      await this.redis.raw.del(this.sessionKey(guestId));
    }

    return { guestId, roomId, matchId };
  }

  consumeReconnectGrace(guestId: string): {
    roomId: string | null;
    matchId: string | null;
    missedEvents: WsEnvelope[];
  } | null {
    const entry = this.disconnectedGrace.get(guestId);
    if (!entry) return null;

    clearTimeout(entry.timer);
    this.disconnectedGrace.delete(guestId);

    return {
      roomId: entry.roomId,
      matchId: entry.matchId,
      missedEvents: entry.missedEvents,
    };
  }

  isInReconnectGrace(guestId: string): boolean {
    return this.disconnectedGrace.has(guestId);
  }

  onModuleDestroy(): void {
    for (const entry of this.disconnectedGrace.values()) {
      clearTimeout(entry.timer);
    }
    this.disconnectedGrace.clear();
  }

  private sessionKey(guestId: string): string {
    return `player:${guestId}:session`;
  }
}
