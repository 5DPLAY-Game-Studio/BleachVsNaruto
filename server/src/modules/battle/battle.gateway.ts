import { Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { IncomingMessage } from 'http';
import type { RawData } from 'ws';
import type WebSocket from 'ws';
import { ErrorCode } from '../../common/enums/error-code.enum';
import { AppException } from '../../common/exceptions/app.exception';
import {
  buildServerEnvelope,
  CURRENT_PROTOCOL_VERSION,
  parseClientEnvelope,
  WsEnvelope,
} from '../../infrastructure/websocket/ws-protocol';
import { GuestService } from '../guest/guest.service';
import { MetricsService } from '../metrics/metrics.service';
import { HeartbeatService } from '../network/heartbeat.service';
import { NetworkMetricsService } from '../network/network-metrics.service';
import { ActiveClientSession, PresenceService } from '../presence/presence.service';
import { RoomsService } from '../rooms/rooms.service';
import { toPublicRoom } from '../rooms/room.types';

export type BattleEventHandler = (
  session: ActiveClientSession,
  envelope: WsEnvelope,
) => Promise<void> | void;

@WebSocketGateway({ path: '/battle' })
export class BattleGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  private readonly logger = new Logger(BattleGateway.name);
  private battleEventHandler: BattleEventHandler | null = null;
  private battleGraceExpiredHandler:
    | ((entry: {
        guestId: string;
        roomId: string | null;
        matchId: string | null;
      }) => Promise<void> | void)
    | null = null;
  private battleResumeProvider:
    | ((matchId: string, lastAckTick?: number) => unknown)
    | null = null;

  constructor(
    private readonly guestService: GuestService,
    private readonly roomsService: RoomsService,
    private readonly presence: PresenceService,
    private readonly metrics: NetworkMetricsService,
    private readonly heartbeat: HeartbeatService,
    @Optional() private readonly promMetrics?: MetricsService,
  ) {}

  registerBattleHandler(
    onEvent: BattleEventHandler,
    onGraceExpired?: (entry: {
      guestId: string;
      roomId: string | null;
      matchId: string | null;
    }) => Promise<void> | void,
    onResumeSnapshot?: (matchId: string, lastAckTick?: number) => unknown,
  ): void {
    this.battleEventHandler = onEvent;
    this.battleGraceExpiredHandler = onGraceExpired ?? null;
    this.battleResumeProvider = onResumeSnapshot ?? null;
  }

  onModuleInit(): void {
    this.heartbeat.startWatchdog({
      getTrackedGuests: () =>
        this.presence.getAllOnline().map((s) => ({
          guestId: s.guestId,
          inBattle: s.matchId !== null,
        })),
      onSuspect: (guestId, missedCount) => {
        const session = this.presence.getByGuestId(guestId);
        if (!session) return;
        this.logger.warn({
          event: 'HEARTBEAT_SUSPECT',
          playerId: guestId,
          roomId: session.roomId,
          matchId: session.matchId,
          missedCount,
        });
        this.presence.sendToGuest(guestId, 'connection:warning', {
          reason: 'HEARTBEAT_SUSPECT',
          missedHeartbeats: missedCount,
        });
        if (session.roomId) {
          this.presence.broadcastRoom(
            session.roomId,
            'connection:warning',
            {
              guestId,
              reason: 'OPPONENT_UNSTABLE',
              missedHeartbeats: missedCount,
            },
            { excludeGuestId: guestId, matchId: session.matchId ?? undefined },
          );
        }
      },
      onTimeout: (guestId) => {
        const session = this.presence.getByGuestId(guestId);
        if (!session) return;
        this.logger.warn({
          event: 'PLAYER_DISCONNECTED',
          playerId: guestId,
          roomId: session.roomId,
          matchId: session.matchId,
          reason: 'HEARTBEAT_TIMEOUT',
        });
        try {
          session.socket.close(4003, 'HEARTBEAT_TIMEOUT');
        } catch {
          // ignore
        }
      },
    });
  }

  onModuleDestroy(): void {
    this.heartbeat.stopWatchdog();
  }

  async handleConnection(client: WebSocket, req: IncomingMessage): Promise<void> {
    const token = this.extractToken(req);
    if (!token) {
      this.sendRawError(client, ErrorCode.INVALID_SESSION, 'Missing guest token');
      client.close(4001, 'INVALID_SESSION');
      return;
    }

    const guest = await this.guestService.validateToken(token);
    if (!guest) {
      this.sendRawError(
        client,
        ErrorCode.INVALID_SESSION,
        'Guest session is invalid or expired',
      );
      client.close(4001, 'INVALID_SESSION');
      return;
    }

    const { session, wasReconnecting } = await this.presence.registerConnection(
      guest.id,
      guest.displayName,
      client,
    );
    this.metrics.init(guest.id);
    this.promMetrics?.activeWsConnections.set(this.presence.getAllOnline().length);

    client.on('message', (raw: RawData) => {
      void this.onRawMessage(client, raw);
    });

    this.presence.sendToGuest(guest.id, 'session:connected', {
      guestId: guest.id,
      displayName: guest.displayName,
      protocolVersion: CURRENT_PROTOCOL_VERSION,
      canResume: wasReconnecting,
      roomId: session.roomId,
      matchId: session.matchId,
      heartbeatIntervalMs: this.heartbeat.getPolicy().intervalMs,
      serverTime: Date.now(),
    });
  }

  async handleDisconnect(client: WebSocket): Promise<void> {
    const existing = this.presence.getBySocket(client);
    const inBattle = Boolean(existing?.matchId);
    const policy = this.heartbeat.getPolicy();
    const graceMs = inBattle ? policy.battleGraceMs : policy.lobbyTimeoutMs;

    const disconnected = await this.presence.handleDisconnect(
      client,
      graceMs,
      async (entry) => {
        await this.onGraceExpired(entry);
      },
    );

    if (!disconnected) return;

    this.metrics.remove(disconnected.guestId);
    this.promMetrics?.activeWsConnections.set(this.presence.getAllOnline().length);
    this.promMetrics?.wsDisconnects.inc({ reason: 'SOCKET_CLOSED' });
    this.logger.warn({
      event: 'PLAYER_DISCONNECTED',
      playerId: disconnected.guestId,
      roomId: disconnected.roomId,
      matchId: disconnected.matchId,
      gracePeriodMs: graceMs,
      reason: 'SOCKET_CLOSED',
    });

    if (disconnected.roomId) {
      this.presence.broadcastRoom(
        disconnected.roomId,
        'connection:warning',
        {
          guestId: disconnected.guestId,
          reason: 'PLAYER_DISCONNECTED',
          gracePeriodMs: graceMs,
        },
        {
          excludeGuestId: disconnected.guestId,
          matchId: disconnected.matchId ?? undefined,
        },
      );
    }
  }

  private async onRawMessage(client: WebSocket, raw: RawData): Promise<void> {
    const session = this.presence.getBySocket(client);
    if (!session) {
      this.sendRawError(client, ErrorCode.INVALID_SESSION, 'Session not registered');
      client.close(4001, 'INVALID_SESSION');
      return;
    }

    const text = typeof raw === 'string' ? raw : raw.toString('utf8');
    const parsed = parseClientEnvelope(text, CURRENT_PROTOCOL_VERSION);
    if (!parsed.ok) {
      this.presence.sendToGuest(session.guestId, 'error', {
        code: parsed.code,
        message: parsed.message,
        retryable: false,
      });
      return;
    }

    const env = parsed.envelope;
    if (session.dedup.isDuplicate(env.eventId)) {
      return;
    }

    try {
      await this.dispatchEvent(session, env);
    } catch (err) {
      if (err instanceof AppException) {
        this.presence.sendToGuest(session.guestId, 'error', {
          code: err.code,
          message: err.message,
          retryable: err.retryable,
          eventId: env.eventId,
        });
      } else {
        this.logger.error({
          event: 'WS_HANDLER_ERROR',
          playerId: session.guestId,
          type: env.type,
          err: err instanceof Error ? err.message : String(err),
        });
        this.presence.sendToGuest(session.guestId, 'error', {
          code: ErrorCode.INTERNAL_ERROR,
          message: 'Internal realtime server error',
          retryable: true,
          eventId: env.eventId,
        });
      }
    }
  }

  private async dispatchEvent(
    session: ActiveClientSession,
    env: WsEnvelope,
  ): Promise<void> {
    switch (env.type) {
      case 'room:subscribe':
        await this.handleRoomSubscribe(session, env);
        break;
      case 'player:ready':
        await this.handlePlayerReady(session, env);
        break;
      case 'player:leave':
        await this.handlePlayerLeave(session, env);
        break;
      case 'network:heartbeat':
        this.handleHeartbeat(session, env);
        break;
      case 'session:resume':
        await this.handleSessionResume(session, env);
        break;
      default:
        if (env.type.startsWith('battle:') && this.battleEventHandler) {
          await this.battleEventHandler(session, env);
        } else {
          this.presence.sendToGuest(session.guestId, 'error', {
            code: 'PROTOCOL_ERROR',
            message: `Unsupported event type: ${env.type}`,
            retryable: false,
            eventId: env.eventId,
          });
        }
        break;
    }
  }

  private async handleRoomSubscribe(
    session: ActiveClientSession,
    env: WsEnvelope,
  ): Promise<void> {
    const roomId =
      env.roomId ??
      (typeof env.payload?.roomId === 'string' ? env.payload.roomId : null);

    if (!roomId) {
      this.presence.sendToGuest(session.guestId, 'error', {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'roomId is required for room:subscribe',
        retryable: false,
      });
      return;
    }

    const room = await this.roomsService.getRoomDomainById(roomId);
    if (!room) {
      this.presence.sendToGuest(session.guestId, 'error', {
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        retryable: false,
      });
      return;
    }

    const isMember = room.players.some((p) => p.guestId === session.guestId);
    if (!isMember) {
      this.presence.sendToGuest(session.guestId, 'error', {
        code: ErrorCode.INVALID_SESSION,
        message: 'You are not a member of this room',
        retryable: false,
      });
      return;
    }

    await this.presence.subscribeRoom(session.guestId, room.id);
    if (room.matchId) {
      this.presence.bindMatch(session.guestId, room.matchId);
    }

    const publicRoom = toPublicRoom(room);
    this.presence.sendToGuest(session.guestId, 'room:updated', {
      room: publicRoom,
    });
    this.presence.broadcastRoom(
      room.id,
      'player:joined',
      {
        guestId: session.guestId,
        displayName: session.displayName,
        room: publicRoom,
      },
      { excludeGuestId: session.guestId },
    );
  }

  private async handlePlayerReady(
    session: ActiveClientSession,
    env: WsEnvelope,
  ): Promise<void> {
    const roomId = env.roomId ?? session.roomId;
    if (!roomId || typeof env.payload?.ready !== 'boolean') {
      this.presence.sendToGuest(session.guestId, 'error', {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'roomId and boolean payload.ready are required',
        retryable: false,
      });
      return;
    }

    const updated = await this.roomsService.setReady(
      roomId,
      {
        id: session.guestId,
        displayName: session.displayName,
        tokenHash: '',
      },
      env.payload.ready,
    );

    this.presence.broadcastRoom(roomId, 'room:updated', { room: updated });
  }

  private async handlePlayerLeave(
    session: ActiveClientSession,
    env: WsEnvelope,
  ): Promise<void> {
    const roomId = env.roomId ?? session.roomId;
    if (!roomId) return;

    const result = await this.roomsService.leaveRoom(roomId, {
      id: session.guestId,
      displayName: session.displayName,
      tokenHash: '',
    });

    this.presence.unsubscribeRoom(session.guestId, roomId);
    this.presence.broadcastRoom(roomId, 'player:left', {
      guestId: session.guestId,
      roomDeleted: result.deleted,
      room: result.room,
    });
    if (result.room) {
      this.presence.broadcastRoom(roomId, 'room:updated', { room: result.room });
    }
  }

  private handleHeartbeat(
    session: ActiveClientSession,
    env: WsEnvelope,
  ): void {
    const clientSentAt =
      typeof env.payload?.clientSentAt === 'number'
        ? env.payload.clientSentAt
        : env.timestamp;
    const reportedRttMs =
      typeof env.payload?.lastRttMs === 'number'
        ? env.payload.lastRttMs
        : undefined;
    const clientFps =
      typeof env.payload?.clientFps === 'number'
        ? env.payload.clientFps
        : undefined;

    const snap = this.metrics.recordHeartbeat(session.guestId, {
      sequence: env.sequence,
      clientSentAt,
      reportedRttMs,
      clientFps,
    });
    if (reportedRttMs !== undefined) {
      this.promMetrics?.playerRttMs.observe(snap.rttMs);
    }

    this.presence.sendToGuest(session.guestId, 'network:pong', {
      clientSentAt,
      serverTime: Date.now(),
      metrics: {
        rttMs: snap.rttMs,
        avgRttMs: snap.avgRttMs,
        jitterMs: snap.jitterMs,
        packetLossRate: snap.packetLossRate,
      },
    });
  }

  private async handleSessionResume(
    session: ActiveClientSession,
    env?: WsEnvelope,
  ): Promise<void> {
    const grace = this.presence.consumeReconnectGrace(session.guestId);
    const targetRoomId = grace?.roomId ?? session.roomId;

    if (!targetRoomId) {
      this.presence.sendToGuest(session.guestId, 'session:restored', {
        restored: false,
        room: null,
        matchId: null,
        battle: null,
        missedEvents: [],
        serverTime: Date.now(),
      });
      return;
    }

    const room = await this.roomsService.getRoomDomainById(targetRoomId);
    if (!room || !room.players.some((p) => p.guestId === session.guestId)) {
      this.presence.unsubscribeRoom(session.guestId, targetRoomId);
      this.presence.sendToGuest(session.guestId, 'session:restored', {
        restored: false,
        room: null,
        matchId: null,
        battle: null,
        missedEvents: [],
        serverTime: Date.now(),
      });
      return;
    }

    await this.presence.subscribeRoom(session.guestId, room.id);
    this.presence.bindMatch(session.guestId, room.matchId);
    this.promMetrics?.reconnectSuccess.inc();

    const lastAckTick =
      typeof env?.payload?.lastAckTick === 'number'
        ? env.payload.lastAckTick
        : undefined;
    const battleSnapshot =
      room.matchId && this.battleResumeProvider
        ? this.battleResumeProvider(room.matchId, lastAckTick)
        : null;

    const publicRoom = toPublicRoom(room);
    this.presence.sendToGuest(session.guestId, 'session:restored', {
      restored: true,
      room: publicRoom,
      matchId: room.matchId,
      battle: battleSnapshot,
      missedEvents: grace?.missedEvents ?? [],
      serverTime: Date.now(),
    });

    this.presence.broadcastRoom(
      room.id,
      'connection:restored',
      {
        guestId: session.guestId,
        displayName: session.displayName,
        room: publicRoom,
      },
      { excludeGuestId: session.guestId, matchId: room.matchId ?? undefined },
    );
  }

  private async onGraceExpired(entry: {
    guestId: string;
    roomId: string | null;
    matchId: string | null;
  }): Promise<void> {
    this.logger.warn({
      event: 'RECONNECT_GRACE_EXPIRED',
      playerId: entry.guestId,
      roomId: entry.roomId,
      matchId: entry.matchId,
    });

    if (entry.matchId && this.battleGraceExpiredHandler) {
      await this.battleGraceExpiredHandler(entry);
      return;
    }

    if (entry.roomId) {
      try {
        const res = await this.roomsService.leaveRoom(entry.roomId, {
          id: entry.guestId,
          displayName: '',
          tokenHash: '',
        });
        this.presence.broadcastRoom(entry.roomId, 'player:left', {
          guestId: entry.guestId,
          reason: 'DISCONNECT_TIMEOUT',
          roomDeleted: res.deleted,
          room: res.room,
        });
        if (res.room) {
          this.presence.broadcastRoom(entry.roomId, 'room:updated', {
            room: res.room,
          });
        }
      } catch {
        // Room already deleted or player already left
      }
    }
  }

  private extractToken(req: IncomingMessage): string | null {
    const auth = req.headers.authorization;
    if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
      const t = auth.slice('Bearer '.length).trim();
      if (t.length > 0) return t;
    }

    if (req.url) {
      try {
        const url = new URL(req.url, 'http://localhost');
        const q = url.searchParams.get('token');
        if (q && q.trim().length > 0) return q.trim();
      } catch {
        return null;
      }
    }

    return null;
  }

  private sendRawError(
    client: WebSocket,
    code: string,
    message: string,
  ): void {
    if (client.readyState !== 1) return;
    const env = buildServerEnvelope('error', 0, {
      code,
      message,
      retryable: false,
    });
    try {
      client.send(JSON.stringify(env));
    } catch {
      // ignore
    }
  }
}
