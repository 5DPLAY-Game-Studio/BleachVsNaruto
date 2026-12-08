export type BattlePhase =
  | 'CHARACTER_SELECT'
  | 'LOADING'
  | 'FIGHTING'
  | 'ROUND_END'
  | 'MATCH_END'
  | 'DISPUTED'
  | 'FORFEIT';

export type BattleOutcome = 'FINISHED' | 'FORFEIT' | 'DISPUTED' | 'ABORTED';

export interface BattlePlayerState {
  guestId: string;
  displayName: string;
  slot: 1 | 2;
  fighterId: string | null;
  assistId: string | null;
  selectionLocked: boolean;
  loaded: boolean;
  wins: number;
}

export interface TickBundle {
  tick: number;
  p1Input: number;
  p2Input: number;
}

export interface BattleCheckpoint {
  tick: number;
  round: number;
  gameTime: number;
  p1Hp: number;
  p1Qi: number;
  p1X: number;
  p1Y: number;
  p2Hp: number;
  p2Qi: number;
  p2X: number;
  p2Y: number;
  p1Wins: number;
  p2Wins: number;
}

export interface RoundClaim {
  round: number;
  winnerSlot: 0 | 1 | 2; // 0 = draw, 1 = P1, 2 = P2
  isTimeOver: boolean;
  isDraw: boolean;
  p1Hp: number;
  p2Hp: number;
  p1Wins: number;
  p2Wins: number;
}

export interface BattleSessionState {
  matchId: string;
  roomId: string;
  roomCode: string;
  phase: BattlePhase;
  seed: number; // deterministic uint32 seed for KyoSeedRandom
  lockKeyframe: number; // frames per lockstep tick (default 2 at 30 FPS)
  roundsToWin: number; // default 2 (best-of-3)
  mapId: string;
  players: [BattlePlayerState, BattlePlayerState];
  currentRound: number;
  currentTick: number;
  pendingInputs: Map<number, { p1?: number; p2?: number }>;
  tickHistory: TickBundle[];
  checkpoints: Map<number, { p1?: BattleCheckpoint; p2?: BattleCheckpoint }>;
  roundClaims: Map<number, { p1?: RoundClaim; p2?: RoundClaim }>;
  desyncCount: number;
  winnerGuestId: string | null;
  outcome: BattleOutcome | null;
  disputeReason: string | null;
  startedAt: number;
  endedAt: number | null;
}

export interface PublicBattleState {
  matchId: string;
  roomId: string;
  roomCode: string;
  phase: BattlePhase;
  seed: number;
  lockKeyframe: number;
  roundsToWin: number;
  mapId: string;
  currentRound: number;
  currentTick: number;
  players: [BattlePlayerState, BattlePlayerState];
  winnerGuestId: string | null;
  outcome: BattleOutcome | null;
}

export function toPublicBattleState(s: BattleSessionState): PublicBattleState {
  return {
    matchId: s.matchId,
    roomId: s.roomId,
    roomCode: s.roomCode,
    phase: s.phase,
    seed: s.seed,
    lockKeyframe: s.lockKeyframe,
    roundsToWin: s.roundsToWin,
    mapId: s.mapId,
    currentRound: s.currentRound,
    currentTick: s.currentTick,
    players: [
      { ...s.players[0] },
      { ...s.players[1] },
    ],
    winnerGuestId: s.winnerGuestId,
    outcome: s.outcome,
  };
}
