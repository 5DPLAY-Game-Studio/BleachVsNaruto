import { BattleEngine, MAX_INPUT_MASK } from '../src/modules/battle/battle.engine';

describe('Stage 4 — BattleEngine Pure Domain Unit Tests', () => {
  const engine = new BattleEngine();

  function makeFightingSession() {
    const s = engine.createSession({
      matchId: 'm-1',
      roomId: 'r-1',
      roomCode: 'BVN12345',
      seed: 42,
      players: [
        { guestId: 'p1', displayName: 'Ichigo' },
        { guestId: 'p2', displayName: 'Naruto' },
      ],
    });
    engine.submitSelection(s, 'p1', { fighterId: 'random', mapId: 'random', locked: true });
    engine.submitSelection(s, 'p2', { fighterId: 'naruto', locked: true });
    engine.markLoaded(s, 'p1');
    engine.markLoaded(s, 'p2');
    return s;
  }

  it('deterministically resolves random fighter/map and transitions SELECT -> LOADING -> FIGHTING', () => {
    const s = engine.createSession({
      matchId: 'm-1',
      roomId: 'r-1',
      roomCode: 'BVN12345',
      seed: 99,
      players: [
        { guestId: 'p1', displayName: 'P1' },
        { guestId: 'p2', displayName: 'P2' },
      ],
    });

    expect(s.phase).toBe('CHARACTER_SELECT');
    const r1 = engine.submitSelection(s, 'p1', { fighterId: 'random', mapId: 'random', locked: true });
    expect(r1.ok && r1.allLocked).toBe(false);
    expect(s.players[0].fighterId).not.toBe('random');
    expect(s.mapId).not.toBe('random');

    const r2 = engine.submitSelection(s, 'p2', { fighterId: 'sasuke', locked: true });
    expect(r2.ok && r2.allLocked).toBe(true);
    expect(s.phase).toBe('LOADING');

    engine.markLoaded(s, 'p1');
    expect(s.phase).toBe('LOADING');
    engine.markLoaded(s, 'p2');
    expect(s.phase).toBe('FIGHTING');
  });

  it('validates 10-bit input masks, pairs lockstep ticks, and replays missed ticks', () => {
    const s = makeFightingSession();

    // Reject invalid input masks and unauthorized players
    const badMask = engine.submitInput(s, 'p1', 0, MAX_INPUT_MASK + 1);
    expect(badMask.ok).toBe(false);
    const intruder = engine.submitInput(s, 'hacker', 0, 1);
    expect(intruder.ok).toBe(false);
    const futureTick = engine.submitInput(s, 'p1', 50, 1);
    expect(futureTick.ok).toBe(false);

    // P1 submits tick 0 -> waiting for P2
    const p1t0 = engine.submitInput(s, 'p1', 0, 0b0001100000);
    expect(p1t0.ok && p1t0.emittedBundles).toHaveLength(0);

    // P2 submits tick 0 -> emits paired bundle
    const p2t0 = engine.submitInput(s, 'p2', 0, 0b0010000100);
    expect(p2t0.ok && p2t0.emittedBundles).toEqual([
      { tick: 0, p1Input: 0b0001100000, p2Input: 0b0010000100 },
    ]);
    expect(s.currentTick).toBe(1);

    // Out-of-order buffering: P1 sends tick 1 and 2, then P2 sends 2 and 1 -> drains both in order
    engine.submitInput(s, 'p1', 1, 1);
    engine.submitInput(s, 'p1', 2, 2);
    engine.submitInput(s, 'p2', 2, 20);
    const drain = engine.submitInput(s, 'p2', 1, 10);
    expect(drain.ok && drain.emittedBundles).toEqual([
      { tick: 1, p1Input: 1, p2Input: 10 },
      { tick: 2, p1Input: 2, p2Input: 20 },
    ]);

    expect(engine.getMissedTicks(s, 0)).toHaveLength(2);
  });

  it('flags persistent state checkpoint divergence as DISPUTED', () => {
    const s = makeFightingSession();
    const base = {
      tick: 60,
      round: 1,
      gameTime: 55,
      p1Hp: 1000,
      p1Qi: 100,
      p1X: 200,
      p1Y: 300,
      p2Hp: 900,
      p2Qi: 80,
      p2X: 500,
      p2Y: 300,
      p1Wins: 0,
      p2Wins: 0,
    };

    engine.submitCheckpoint(s, 'p1', base);
    const warn = engine.submitCheckpoint(s, 'p2', { ...base, p2Hp: 1000 });
    expect(warn.ok && warn.status).toBe('DESYNC_WARNING');

    engine.submitCheckpoint(s, 'p1', { ...base, tick: 120 });
    const fatal = engine.submitCheckpoint(s, 'p2', { ...base, tick: 120, p2Hp: 1000 });
    expect(fatal.ok && fatal.status).toBe('DESYNC_FATAL');
    expect(s.phase).toBe('DISPUTED');
    expect(s.winnerGuestId).toBeNull();
  });

  it('requires dual-client consensus on round claims and rejects unilateral victory fraud', () => {
    const s = makeFightingSession();

    // P1 claims P1 won round 1; hacked P2 claims P2 won round 1 -> DISPUTED
    const c1 = engine.submitRoundClaim(s, 'p1', {
      round: 1,
      winnerSlot: 1,
      isTimeOver: false,
      isDraw: false,
      p1Hp: 800,
      p2Hp: 0,
      p1Wins: 1,
      p2Wins: 0,
    });
    expect(c1.ok && c1.status).toBe('WAITING_PEER');

    const c2 = engine.submitRoundClaim(s, 'p2', {
      round: 1,
      winnerSlot: 2,
      isTimeOver: false,
      isDraw: false,
      p1Hp: 0,
      p2Hp: 800,
      p1Wins: 0,
      p2Wins: 1,
    });
    expect(c2.ok && c2.status).toBe('DISPUTED');
    expect(s.phase).toBe('DISPUTED');
    expect(s.winnerGuestId).toBeNull();
  });

  it('awards authoritative FORFEIT win when a player times out', () => {
    const s = makeFightingSession();
    const res = engine.forfeitPlayer(s, 'p2');
    expect(res.ok && res.winnerGuestId).toBe('p1');
    expect(s.phase).toBe('FORFEIT');
    expect(s.outcome).toBe('FORFEIT');
  });
});
