import {
  BattleCheckpoint,
  BattlePlayerState,
  BattleSessionState,
  RoundClaim,
  TickBundle,
} from './battle-state';

export const MAX_INPUT_MASK = 0x3ff; // 10-bit mask matching AS3 GameSocketInput (0..1023)
export const MAX_TICK_LOOKAHEAD = 8;
export const MAX_TICK_HISTORY = 600; // ~40s at 15 ticks/sec
export const POSITION_TOLERANCE_PX = 4;
export const MAX_DESYNC_STRIKES = 2;

const DEFAULT_RANDOM_FIGHTERS = [
  'ichigo',
  'naruto',
  'sasuke',
  'rukia',
  'renji',
  'kakashi',
];
const DEFAULT_RANDOM_MAPS = ['xianshi', 'konoha', 'hueco_mundo'];

export interface CreateBattleSessionParams {
  matchId: string;
  roomId: string;
  roomCode: string;
  seed: number;
  players: [
    { guestId: string; displayName: string },
    { guestId: string; displayName: string },
  ];
  lockKeyframe?: number;
  roundsToWin?: number;
}

export type EngineError = {
  ok: false;
  code: string;
  message: string;
};

export type SelectionResult =
  | EngineError
  | {
      ok: true;
      allLocked: boolean;
      phaseChanged: boolean;
    };

export type LoadedResult =
  | EngineError
  | {
      ok: true;
      allLoaded: boolean;
      phaseChanged: boolean;
    };

export type InputResult =
  | EngineError
  | {
      ok: true;
      duplicate: boolean;
      emittedBundles: TickBundle[];
    };

export type CheckpointResult =
  | EngineError
  | {
      ok: true;
      status: 'WAITING_PEER' | 'MATCHED' | 'DESYNC_WARNING' | 'DESYNC_FATAL';
      reason?: string;
    };

export type RoundClaimResult =
  | EngineError
  | {
      ok: true;
      status: 'WAITING_PEER' | 'ROUND_RESOLVED' | 'MATCH_FINISHED' | 'DISPUTED';
      round: number;
      winnerSlot?: 0 | 1 | 2;
      isDraw?: boolean;
      isTimeOver?: boolean;
      nextRound?: number;
      winnerGuestId?: string | null;
      reason?: string;
    };

export type ForfeitResult =
  | EngineError
  | {
      ok: true;
      winnerGuestId: string;
      loserGuestId: string;
    };

/**
 * Pure domain Battle Engine (zero NestJS/Redis/DB dependency).
 * Implements centralized server-relayed lockstep + dual-client consensus verification.
 */
export class BattleEngine {
  createSession(params: CreateBattleSessionParams): BattleSessionState {
    const safeSeed = (params.seed >>> 0) || 1;
    const players: [BattlePlayerState, BattlePlayerState] = [
      {
        guestId: params.players[0].guestId,
        displayName: params.players[0].displayName,
        slot: 1,
        fighterId: null,
        assistId: null,
        selectionLocked: false,
        loaded: false,
        wins: 0,
      },
      {
        guestId: params.players[1].guestId,
        displayName: params.players[1].displayName,
        slot: 2,
        fighterId: null,
        assistId: null,
        selectionLocked: false,
        loaded: false,
        wins: 0,
      },
    ];

    return {
      matchId: params.matchId,
      roomId: params.roomId,
      roomCode: params.roomCode,
      phase: 'CHARACTER_SELECT',
      seed: safeSeed,
      lockKeyframe: params.lockKeyframe ?? 2,
      roundsToWin: params.roundsToWin ?? 2,
      mapId: DEFAULT_RANDOM_MAPS[safeSeed % DEFAULT_RANDOM_MAPS.length],
      players,
      currentRound: 1,
      currentTick: 0,
      pendingInputs: new Map(),
      tickHistory: [],
      checkpoints: new Map(),
      roundClaims: new Map(),
      desyncCount: 0,
      winnerGuestId: null,
      outcome: null,
      disputeReason: null,
      startedAt: Date.now(),
      endedAt: null,
    };
  }

  findPlayer(
    session: BattleSessionState,
    guestId: string,
  ): BattlePlayerState | null {
    if (session.players[0].guestId === guestId) return session.players[0];
    if (session.players[1].guestId === guestId) return session.players[1];
    return null;
  }

  submitSelection(
    session: BattleSessionState,
    guestId: string,
    input: {
      fighterId?: string;
      assistId?: string;
      mapId?: string;
      locked?: boolean;
    },
  ): SelectionResult {
    const player = this.findPlayer(session, guestId);
    if (!player) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Player does not belong to this match',
      };
    }

    if (session.phase !== 'CHARACTER_SELECT') {
      return {
        ok: false,
        code: 'INVALID_BATTLE_PHASE',
        message: `Cannot select character during phase ${session.phase}`,
      };
    }

    if (typeof input.fighterId === 'string' && input.fighterId.trim().length > 0) {
      const cleanFighter = input.fighterId.trim().slice(0, 64);
      player.fighterId =
        cleanFighter === 'random'
          ? this.pickDeterministic(
              DEFAULT_RANDOM_FIGHTERS,
              session.seed + player.slot * 31,
            )
          : cleanFighter;
    }

    if (typeof input.assistId === 'string' && input.assistId.trim().length > 0) {
      player.assistId = input.assistId.trim().slice(0, 64);
    }

    // Slot 1 (host) can pick map during character select
    if (
      player.slot === 1 &&
      typeof input.mapId === 'string' &&
      input.mapId.trim().length > 0
    ) {
      const cleanMap = input.mapId.trim().slice(0, 64);
      session.mapId =
        cleanMap === 'random'
          ? this.pickDeterministic(DEFAULT_RANDOM_MAPS, session.seed + 97)
          : cleanMap;
    }

    if (typeof input.locked === 'boolean') {
      if (input.locked && !player.fighterId) {
        return {
          ok: false,
          code: 'VALIDATION_ERROR',
          message: 'Must choose a fighter before locking selection',
        };
      }
      player.selectionLocked = input.locked;
    }

    const allLocked =
      session.players[0].selectionLocked && session.players[1].selectionLocked;
    if (allLocked) {
      session.phase = 'LOADING';
      return { ok: true, allLocked: true, phaseChanged: true };
    }

    return { ok: true, allLocked: false, phaseChanged: false };
  }

  markLoaded(session: BattleSessionState, guestId: string): LoadedResult {
    const player = this.findPlayer(session, guestId);
    if (!player) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Player does not belong to this match',
      };
    }

    if (session.phase !== 'LOADING') {
      return {
        ok: false,
        code: 'INVALID_BATTLE_PHASE',
        message: `Cannot mark loaded during phase ${session.phase}`,
      };
    }

    player.loaded = true;
    const allLoaded = session.players[0].loaded && session.players[1].loaded;
    if (allLoaded) {
      session.phase = 'FIGHTING';
      session.currentRound = 1;
      session.currentTick = 0;
      session.pendingInputs.clear();
      session.tickHistory = [];
      return { ok: true, allLoaded: true, phaseChanged: true };
    }

    return { ok: true, allLoaded: false, phaseChanged: false };
  }

  submitInput(
    session: BattleSessionState,
    guestId: string,
    tick: number,
    inputMask: number,
  ): InputResult {
    // 1. Verify player belongs to match
    const player = this.findPlayer(session, guestId);
    if (!player) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Player does not belong to this match',
      };
    }

    // 2. Verify match is actively fighting
    if (session.phase !== 'FIGHTING') {
      return {
        ok: false,
        code: 'INVALID_BATTLE_PHASE',
        message: `Inputs are only accepted in FIGHTING phase (current: ${session.phase})`,
      };
    }

    // 3. Validate 10-bit input mask (0..1023)
    if (
      !Number.isInteger(inputMask) ||
      inputMask < 0 ||
      inputMask > MAX_INPUT_MASK
    ) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: `inputMask must be an integer between 0 and ${MAX_INPUT_MASK}`,
      };
    }

    // 4. Validate tick window
    if (!Number.isInteger(tick) || tick < 0) {
      return {
        ok: false,
        code: 'INVALID_TICK',
        message: 'tick must be a non-negative integer',
      };
    }
    if (tick < session.currentTick) {
      // Stale/duplicate tick already committed — ignore safely
      return { ok: true, duplicate: true, emittedBundles: [] };
    }
    if (tick > session.currentTick + MAX_TICK_LOOKAHEAD) {
      return {
        ok: false,
        code: 'TICK_OUT_OF_WINDOW',
        message: `tick ${tick} exceeds lookahead window (currentTick=${session.currentTick})`,
      };
    }

    let slotEntry = session.pendingInputs.get(tick);
    if (!slotEntry) {
      slotEntry = {};
      session.pendingInputs.set(tick, slotEntry);
    }

    const slotKey = player.slot === 1 ? 'p1' : 'p2';
    if (slotEntry[slotKey] !== undefined) {
      return { ok: true, duplicate: true, emittedBundles: [] };
    }
    slotEntry[slotKey] = inputMask;

    // Drain consecutive ticks where both P1 and P2 have submitted inputs
    const emittedBundles: TickBundle[] = [];
    while (true) {
      const next = session.pendingInputs.get(session.currentTick);
      if (!next || next.p1 === undefined || next.p2 === undefined) {
        break;
      }

      const bundle: TickBundle = {
        tick: session.currentTick,
        p1Input: next.p1,
        p2Input: next.p2,
      };
      session.pendingInputs.delete(session.currentTick);
      session.tickHistory.push(bundle);
      if (session.tickHistory.length > MAX_TICK_HISTORY) {
        session.tickHistory.shift();
      }
      emittedBundles.push(bundle);
      session.currentTick += 1;
    }

    return {
      ok: true,
      duplicate: false,
      emittedBundles,
    };
  }

  submitCheckpoint(
    session: BattleSessionState,
    guestId: string,
    checkpoint: BattleCheckpoint,
  ): CheckpointResult {
    const player = this.findPlayer(session, guestId);
    if (!player) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Player does not belong to this match',
      };
    }
    if (session.phase !== 'FIGHTING') {
      return {
        ok: false,
        code: 'INVALID_BATTLE_PHASE',
        message: 'Checkpoints are only processed during FIGHTING',
      };
    }

    let pair = session.checkpoints.get(checkpoint.tick);
    if (!pair) {
      pair = {};
      session.checkpoints.set(checkpoint.tick, pair);
    }

    const slotKey = player.slot === 1 ? 'p1' : 'p2';
    pair[slotKey] = checkpoint;

    if (!pair.p1 || !pair.p2) {
      return { ok: true, status: 'WAITING_PEER' };
    }

    const mismatch = this.findCheckpointMismatch(pair.p1, pair.p2);
    session.checkpoints.delete(checkpoint.tick);

    if (!mismatch) {
      session.desyncCount = 0;
      return { ok: true, status: 'MATCHED' };
    }

    session.desyncCount += 1;
    if (session.desyncCount >= MAX_DESYNC_STRIKES) {
      session.phase = 'DISPUTED';
      session.outcome = 'DISPUTED';
      session.winnerGuestId = null;
      session.disputeReason = `Persistent state desync: ${mismatch}`;
      session.endedAt = Date.now();
      return {
        ok: true,
        status: 'DESYNC_FATAL',
        reason: session.disputeReason,
      };
    }

    return {
      ok: true,
      status: 'DESYNC_WARNING',
      reason: mismatch,
    };
  }

  submitRoundClaim(
    session: BattleSessionState,
    guestId: string,
    claim: RoundClaim,
  ): RoundClaimResult {
    const player = this.findPlayer(session, guestId);
    if (!player) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Player does not belong to this match',
      };
    }
    if (session.phase !== 'FIGHTING' && session.phase !== 'ROUND_END') {
      return {
        ok: false,
        code: 'INVALID_BATTLE_PHASE',
        message: `Cannot claim round result during phase ${session.phase}`,
      };
    }
    if (claim.round !== session.currentRound) {
      return {
        ok: false,
        code: 'INVALID_ROUND',
        message: `Expected claim for round ${session.currentRound}, received ${claim.round}`,
      };
    }

    let pair = session.roundClaims.get(claim.round);
    if (!pair) {
      pair = {};
      session.roundClaims.set(claim.round, pair);
    }

    const slotKey = player.slot === 1 ? 'p1' : 'p2';
    pair[slotKey] = claim;

    if (!pair.p1 || !pair.p2) {
      session.phase = 'ROUND_END';
      return {
        ok: true,
        status: 'WAITING_PEER',
        round: claim.round,
      };
    }

    // Dual-client consensus check (NFR-02: never trust one client alone)
    const agreed =
      pair.p1.winnerSlot === pair.p2.winnerSlot &&
      pair.p1.isDraw === pair.p2.isDraw &&
      pair.p1.isTimeOver === pair.p2.isTimeOver;

    session.roundClaims.delete(claim.round);

    if (!agreed) {
      session.phase = 'DISPUTED';
      session.outcome = 'DISPUTED';
      session.winnerGuestId = null;
      session.disputeReason = `Conflicting round ${claim.round} claims (P1 reported winnerSlot=${pair.p1.winnerSlot}, P2 reported winnerSlot=${pair.p2.winnerSlot})`;
      session.endedAt = Date.now();
      return {
        ok: true,
        status: 'DISPUTED',
        round: claim.round,
        reason: session.disputeReason,
      };
    }

    if (!pair.p1.isDraw) {
      if (pair.p1.winnerSlot === 1) {
        session.players[0].wins += 1;
      } else if (pair.p1.winnerSlot === 2) {
        session.players[1].wins += 1;
      }
    }

    if (
      session.players[0].wins >= session.roundsToWin ||
      session.players[1].wins >= session.roundsToWin
    ) {
      const winner =
        session.players[0].wins >= session.roundsToWin
          ? session.players[0]
          : session.players[1];
      session.phase = 'MATCH_END';
      session.outcome = 'FINISHED';
      session.winnerGuestId = winner.guestId;
      session.endedAt = Date.now();
      return {
        ok: true,
        status: 'MATCH_FINISHED',
        round: claim.round,
        winnerSlot: pair.p1.winnerSlot,
        isDraw: pair.p1.isDraw,
        isTimeOver: pair.p1.isTimeOver,
        winnerGuestId: winner.guestId,
      };
    }

    // Advance to next round cleanly
    session.currentRound += 1;
    session.currentTick = 0;
    session.pendingInputs.clear();
    session.tickHistory = [];
    session.checkpoints.clear();
    session.phase = 'FIGHTING';

    return {
      ok: true,
      status: 'ROUND_RESOLVED',
      round: claim.round,
      winnerSlot: pair.p1.winnerSlot,
      isDraw: pair.p1.isDraw,
      isTimeOver: pair.p1.isTimeOver,
      nextRound: session.currentRound,
    };
  }

  forfeitPlayer(
    session: BattleSessionState,
    loserGuestId: string,
  ): ForfeitResult {
    if (
      session.phase === 'MATCH_END' ||
      session.phase === 'DISPUTED' ||
      session.phase === 'FORFEIT'
    ) {
      return {
        ok: false,
        code: 'MATCH_ALREADY_FINISHED',
        message: 'Match is already finalized',
      };
    }

    const loser = this.findPlayer(session, loserGuestId);
    if (!loser) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Player does not belong to this match',
      };
    }

    const winner =
      loser.slot === 1 ? session.players[1] : session.players[0];

    session.phase = 'FORFEIT';
    session.outcome = 'FORFEIT';
    session.winnerGuestId = winner.guestId;
    session.endedAt = Date.now();

    return {
      ok: true,
      winnerGuestId: winner.guestId,
      loserGuestId: loser.guestId,
    };
  }

  getMissedTicks(session: BattleSessionState, afterTick: number): TickBundle[] {
    return session.tickHistory.filter((b) => b.tick > afterTick);
  }

  private findCheckpointMismatch(
    a: BattleCheckpoint,
    b: BattleCheckpoint,
  ): string | null {
    if (a.round !== b.round) {
      return `round mismatch (${a.round} vs ${b.round})`;
    }
    if (a.p1Wins !== b.p1Wins || a.p2Wins !== b.p2Wins) {
      return `wins mismatch (${a.p1Wins}-${a.p2Wins} vs ${b.p1Wins}-${b.p2Wins})`;
    }
    if (a.p1Hp !== b.p1Hp || a.p2Hp !== b.p2Hp) {
      return `hp mismatch (P1 ${a.p1Hp}/${b.p1Hp}, P2 ${a.p2Hp}/${b.p2Hp})`;
    }
    if (
      Math.abs(a.p1X - b.p1X) > POSITION_TOLERANCE_PX ||
      Math.abs(a.p1Y - b.p1Y) > POSITION_TOLERANCE_PX ||
      Math.abs(a.p2X - b.p2X) > POSITION_TOLERANCE_PX ||
      Math.abs(a.p2Y - b.p2Y) > POSITION_TOLERANCE_PX
    ) {
      return `position divergence at tick ${a.tick}`;
    }
    return null;
  }

  private pickDeterministic(list: string[], seed: number): string {
    const idx = Math.abs(seed) % list.length;
    return list[idx];
  }
}
