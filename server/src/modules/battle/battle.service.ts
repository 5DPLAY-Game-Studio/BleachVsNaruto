import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { WsEnvelope } from '../../infrastructure/websocket/ws-protocol';
import { MatchHistoryService } from '../match-history/match-history.service';
import { MetricsService } from '../metrics/metrics.service';
import { ActiveClientSession, PresenceService } from '../presence/presence.service';
import { RoomsRepository } from '../rooms/rooms.repository';
import { RoomsService } from '../rooms/rooms.service';
import { RoomDomainModel } from '../rooms/room.types';
import { BattleEngine } from './battle.engine';
import { BattleGateway } from './battle.gateway';
import {
  BattleCheckpoint,
  BattleSessionState,
  PublicBattleState,
  RoundClaim,
  TickBundle,
  toPublicBattleState,
} from './battle-state';

const BATTLE_STATE_TTL_SEC = 60 * 60; // 1 hour

@Injectable()
export class BattleService implements OnModuleInit {
  private readonly logger = new Logger(BattleService.name);
  private readonly engine = new BattleEngine();
  private readonly sessions = new Map<string, BattleSessionState>();

  constructor(
    private readonly gateway: BattleGateway,
    private readonly roomsService: RoomsService,
    private readonly roomsRepository: RoomsRepository,
    private readonly presence: PresenceService,
    private readonly matchHistory: MatchHistoryService,
    private readonly redis: RedisService,
    @Optional() private readonly promMetrics?: MetricsService,
  ) {}

  onModuleInit(): void {
    this.gateway.registerBattleHandler(
      async (session, env) => this.handleBattleEvent(session, env),
      async (entry) => this.handleGraceExpired(entry),
      (matchId, lastAckTick) => this.getResumeSnapshot(matchId, lastAckTick),
    );

    this.roomsService.registerMatchStartListener(async (room, matchId) => {
      await this.startSessionForRoom(room, matchId);
    });
  }

  async startSessionForRoom(
    room: RoomDomainModel,
    matchId: string,
  ): Promise<PublicBattleState> {
    const p1 = room.players[0];
    const p2 = room.players[1];
    if (!p1.guestId || !p2.guestId) {
      throw new Error('Cannot start battle without 2 players');
    }

    const seed = randomBytes(4).readUInt32BE(0) || 1;
    const state = this.engine.createSession({
      matchId,
      roomId: room.id,
      roomCode: room.code,
      seed,
      players: [
        { guestId: p1.guestId, displayName: p1.displayName ?? 'P1' },
        { guestId: p2.guestId, displayName: p2.displayName ?? 'P2' },
      ],
    });

    this.sessions.set(matchId, state);
    this.promMetrics?.activeBattles.set(this.sessions.size);
    await this.saveStateToRedis(state);

    const publicState = toPublicBattleState(state);
    this.presence.broadcastRoom(
      room.id,
      'battle:state',
      { state: publicState },
      { matchId },
    );

    this.logger.log({
      event: 'BATTLE_SESSION_CREATED',
      matchId,
      roomId: room.id,
      seed,
    });

    return publicState;
  }

  getPublicState(matchId: string): PublicBattleState | null {
    const s = this.sessions.get(matchId);
    return s ? toPublicBattleState(s) : null;
  }

  getResumeSnapshot(
    matchId: string,
    lastAckTick?: number,
  ): { state: PublicBattleState; missedTicks: TickBundle[] } | null {
    const s = this.sessions.get(matchId);
    if (!s) return null;
    const missedTicks =
      typeof lastAckTick === 'number' && Number.isInteger(lastAckTick)
        ? this.engine.getMissedTicks(s, lastAckTick)
        : [];
    return {
      state: toPublicBattleState(s),
      missedTicks,
    };
  }

  async handleBattleEvent(
    client: ActiveClientSession,
    env: WsEnvelope,
  ): Promise<void> {
    const matchId =
      env.matchId ??
      (typeof env.payload?.matchId === 'string' ? env.payload.matchId : null) ??
      client.matchId;

    if (!matchId) {
      this.sendError(client.guestId, 'VALIDATION_ERROR', 'matchId is required', env.eventId);
      return;
    }

    const state = this.sessions.get(matchId);
    if (!state) {
      this.sendError(client.guestId, 'ROOM_NOT_FOUND', 'Battle session not found', env.eventId);
      return;
    }

    switch (env.type) {
      case 'battle:select':
        await this.onSelect(client, state, env);
        break;
      case 'battle:loaded':
        await this.onLoaded(client, state, env);
        break;
      case 'battle:input':
        this.onInput(client, state, env);
        break;
      case 'battle:checkpoint':
        await this.onCheckpoint(client, state, env);
        break;
      case 'battle:round_claim':
        await this.onRoundClaim(client, state, env);
        break;
      default:
        this.sendError(
          client.guestId,
          'PROTOCOL_ERROR',
          `Unsupported battle event: ${env.type}`,
          env.eventId,
        );
    }
  }

  private async onSelect(
    client: ActiveClientSession,
    state: BattleSessionState,
    env: WsEnvelope,
  ): Promise<void> {
    const p = env.payload ?? {};
    const res = this.engine.submitSelection(state, client.guestId, {
      fighterId: typeof p.fighterId === 'string' ? p.fighterId : undefined,
      assistId: typeof p.assistId === 'string' ? p.assistId : undefined,
      mapId: typeof p.mapId === 'string' ? p.mapId : undefined,
      locked: typeof p.locked === 'boolean' ? p.locked : undefined,
    });

    if (!res.ok) {
      this.sendError(client.guestId, res.code, res.message, env.eventId);
      return;
    }

    await this.saveStateToRedis(state);
    const publicState = toPublicBattleState(state);

    this.presence.broadcastRoom(
      state.roomId,
      'battle:select_update',
      { state: publicState },
      { matchId: state.matchId },
    );

    if (res.phaseChanged) {
      this.presence.broadcastRoom(
        state.roomId,
        'battle:state',
        { state: publicState },
        { matchId: state.matchId },
      );
    }
  }

  private async onLoaded(
    client: ActiveClientSession,
    state: BattleSessionState,
    env: WsEnvelope,
  ): Promise<void> {
    const res = this.engine.markLoaded(state, client.guestId);
    if (!res.ok) {
      this.sendError(client.guestId, res.code, res.message, env.eventId);
      return;
    }

    if (res.phaseChanged) {
      const room = await this.roomsRepository.findById(state.roomId);
      if (room) {
        room.status = 'IN_BATTLE';
        room.updatedAt = new Date().toISOString();
        await this.roomsRepository.save(room);
      }
      await this.saveStateToRedis(state);

      this.presence.broadcastRoom(
        state.roomId,
        'battle:state',
        { state: toPublicBattleState(state) },
        { matchId: state.matchId },
      );
    }
  }

  private onInput(
    client: ActiveClientSession,
    state: BattleSessionState,
    env: WsEnvelope,
  ): void {
    const startNs = process.hrtime.bigint();
    const p = env.payload ?? {};
    const tick = typeof p.tick === 'number' ? p.tick : -1;
    const inputMask = typeof p.inputMask === 'number' ? p.inputMask : -1;

    const res = this.engine.submitInput(state, client.guestId, tick, inputMask);
    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    this.promMetrics?.battleTickProcessingMs.observe(elapsedMs);
    if (!res.ok) {
      this.sendError(client.guestId, res.code, res.message, env.eventId);
      return;
    }

    for (const bundle of res.emittedBundles) {
      this.presence.broadcastRoom(
        state.roomId,
        'battle:tick',
        {
          tick: bundle.tick,
          p1Input: bundle.p1Input,
          p2Input: bundle.p2Input,
        },
        { matchId: state.matchId },
      );
    }
  }

  private async onCheckpoint(
    client: ActiveClientSession,
    state: BattleSessionState,
    env: WsEnvelope,
  ): Promise<void> {
    const p = env.payload ?? {};
    const cp: BattleCheckpoint = {
      tick: Number(p.tick),
      round: Number(p.round),
      gameTime: Number(p.gameTime),
      p1Hp: Number(p.p1Hp),
      p1Qi: Number(p.p1Qi),
      p1X: Number(p.p1X),
      p1Y: Number(p.p1Y),
      p2Hp: Number(p.p2Hp),
      p2Qi: Number(p.p2Qi),
      p2X: Number(p.p2X),
      p2Y: Number(p.p2Y),
      p1Wins: Number(p.p1Wins),
      p2Wins: Number(p.p2Wins),
    };

    if (Object.values(cp).some((v) => !Number.isFinite(v))) {
      this.sendError(
        client.guestId,
        'VALIDATION_ERROR',
        'Invalid numeric field in battle:checkpoint',
        env.eventId,
      );
      return;
    }

    const res = this.engine.submitCheckpoint(state, client.guestId, cp);
    if (!res.ok) {
      this.sendError(client.guestId, res.code, res.message, env.eventId);
      return;
    }

    if (res.status === 'DESYNC_WARNING') {
      this.logger.warn({
        event: 'BATTLE_DESYNC_WARNING',
        matchId: state.matchId,
        roomId: state.roomId,
        reason: res.reason,
      });
      this.presence.broadcastRoom(
        state.roomId,
        'connection:warning',
        { reason: 'DESYNC_WARNING', detail: res.reason },
        { matchId: state.matchId },
      );
    } else if (res.status === 'DESYNC_FATAL') {
      this.logger.error({
        event: 'BATTLE_DESYNC_FATAL',
        matchId: state.matchId,
        roomId: state.roomId,
        reason: res.reason,
      });
      await this.finalizeAndBroadcast(state);
    }
  }

  private async onRoundClaim(
    client: ActiveClientSession,
    state: BattleSessionState,
    env: WsEnvelope,
  ): Promise<void> {
    const p = env.payload ?? {};
    const winnerSlot = Number(p.winnerSlot);
    if (![0, 1, 2].includes(winnerSlot)) {
      this.sendError(
        client.guestId,
        'VALIDATION_ERROR',
        'winnerSlot must be 0, 1, or 2',
        env.eventId,
      );
      return;
    }

    const claim: RoundClaim = {
      round: Number(p.round),
      winnerSlot: winnerSlot as 0 | 1 | 2,
      isTimeOver: Boolean(p.isTimeOver),
      isDraw: Boolean(p.isDraw),
      p1Hp: Number(p.p1Hp ?? 0),
      p2Hp: Number(p.p2Hp ?? 0),
      p1Wins: Number(p.p1Wins ?? 0),
      p2Wins: Number(p.p2Wins ?? 0),
    };

    const res = this.engine.submitRoundClaim(state, client.guestId, claim);
    if (!res.ok) {
      this.sendError(client.guestId, res.code, res.message, env.eventId);
      return;
    }

    if (res.status === 'ROUND_RESOLVED') {
      await this.saveStateToRedis(state);
      this.presence.broadcastRoom(
        state.roomId,
        'battle:round_result',
        {
          round: res.round,
          winnerSlot: res.winnerSlot,
          isDraw: res.isDraw,
          isTimeOver: res.isTimeOver,
          nextRound: res.nextRound,
          state: toPublicBattleState(state),
        },
        { matchId: state.matchId },
      );
    } else if (res.status === 'MATCH_FINISHED' || res.status === 'DISPUTED') {
      await this.finalizeAndBroadcast(state);
    }
  }

  private async handleGraceExpired(entry: {
    guestId: string;
    roomId: string | null;
    matchId: string | null;
  }): Promise<void> {
    if (!entry.matchId) return;
    const state = this.sessions.get(entry.matchId);
    if (!state) return;

    const res = this.engine.forfeitPlayer(state, entry.guestId);
    if (!res.ok) return;

    this.logger.warn({
      event: 'BATTLE_FORFEIT',
      matchId: state.matchId,
      roomId: state.roomId,
      winnerId: res.winnerGuestId,
      loserId: res.loserGuestId,
    });

    await this.finalizeAndBroadcast(state);
  }

  private async finalizeAndBroadcast(state: BattleSessionState): Promise<void> {
    const outcome = state.outcome ?? 'ABORTED';
    const [p1, p2] = state.players;

    const playerResults = [p1, p2].map((p) => {
      let result:
        | 'WIN'
        | 'LOSS'
        | 'DRAW'
        | 'FORFEIT_WIN'
        | 'FORFEIT_LOSS'
        | 'DISPUTED';

      if (outcome === 'DISPUTED') {
        result = 'DISPUTED';
      } else if (outcome === 'FORFEIT') {
        result = state.winnerGuestId === p.guestId ? 'FORFEIT_WIN' : 'FORFEIT_LOSS';
      } else if (state.winnerGuestId === null) {
        result = 'DRAW';
      } else {
        result = state.winnerGuestId === p.guestId ? 'WIN' : 'LOSS';
      }

      return {
        guestId: p.guestId,
        characterId: p.fighterId ?? 'unknown',
        result,
      };
    });

    await this.matchHistory.finalizeMatch({
      matchId: state.matchId,
      status: outcome,
      winnerId: state.winnerGuestId,
      playerResults,
    });

    const room = await this.roomsRepository.findById(state.roomId);
    if (room) {
      room.status = 'FINISHED';
      room.updatedAt = new Date().toISOString();
      await this.roomsRepository.save(room);
    }

    await this.redis.raw.del(this.battleStateKey(state.matchId));

    const publicState = toPublicBattleState(state);
    this.presence.broadcastRoom(
      state.roomId,
      'battle:result',
      {
        matchId: state.matchId,
        outcome,
        winnerGuestId: state.winnerGuestId,
        disputeReason: state.disputeReason,
        players: playerResults,
        state: publicState,
      },
      { matchId: state.matchId },
    );

    // Unbind active match from players so they can return to lobby or start a new room
    for (const p of state.players) {
      this.presence.bindMatch(p.guestId, null);
    }

    this.sessions.delete(state.matchId);
    this.promMetrics?.activeBattles.set(this.sessions.size);
    this.promMetrics?.matchesCompleted.inc({ outcome });
  }

  private async saveStateToRedis(state: BattleSessionState): Promise<void> {
    await this.redis.raw.set(
      this.battleStateKey(state.matchId),
      JSON.stringify(toPublicBattleState(state)),
      'EX',
      BATTLE_STATE_TTL_SEC,
    );
  }

  private battleStateKey(matchId: string): string {
    return `battle:${matchId}:state`;
  }

  private sendError(
    guestId: string,
    code: string,
    message: string,
    eventId?: string,
  ): void {
    this.presence.sendToGuest(guestId, 'error', {
      code,
      message,
      retryable: false,
      ...(eventId ? { eventId } : {}),
    });
  }
}
