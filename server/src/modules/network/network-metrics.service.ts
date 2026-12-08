import { Injectable } from '@nestjs/common';

export interface NetworkMetricsSnapshot {
  rttMs: number;
  avgRttMs: number;
  jitterMs: number;
  packetLossRate: number;
  lastHeartbeatAt: number;
  missedHeartbeats: number;
  clientFps: number | null;
}

interface PlayerMetricsState {
  rttWindow: number[];
  lastRttMs: number;
  jitterMs: number;
  lastSeq: number | null;
  receivedCount: number;
  expectedCount: number;
  lastHeartbeatAt: number;
  missedHeartbeats: number;
  clientFps: number | null;
}

const WINDOW_SIZE = 20;

@Injectable()
export class NetworkMetricsService {
  private readonly stats = new Map<string, PlayerMetricsState>();

  init(guestId: string, now = Date.now()): void {
    this.stats.set(guestId, {
      rttWindow: [],
      lastRttMs: 0,
      jitterMs: 0,
      lastSeq: null,
      receivedCount: 0,
      expectedCount: 0,
      lastHeartbeatAt: now,
      missedHeartbeats: 0,
      clientFps: null,
    });
  }

  recordHeartbeat(
    guestId: string,
    params: {
      sequence: number;
      clientSentAt?: number;
      reportedRttMs?: number;
      clientFps?: number;
    },
    now = Date.now(),
  ): NetworkMetricsSnapshot {
    let st = this.stats.get(guestId);
    if (!st) {
      this.init(guestId, now);
      st = this.stats.get(guestId)!;
    }

    // Track sequence gaps for packet loss estimation
    if (st.lastSeq === null) {
      st.expectedCount = 1;
      st.receivedCount = 1;
    } else if (params.sequence > st.lastSeq) {
      st.expectedCount += params.sequence - st.lastSeq;
      st.receivedCount += 1;
    }
    st.lastSeq = Math.max(st.lastSeq ?? 0, params.sequence);

    // Prefer client-measured RTT (from previous pong round-trip) when provided
    const sampleRtt =
      typeof params.reportedRttMs === 'number' &&
      Number.isFinite(params.reportedRttMs) &&
      params.reportedRttMs >= 0 &&
      params.reportedRttMs < 30_000
        ? Math.round(params.reportedRttMs)
        : st.lastRttMs;

    if (st.rttWindow.length > 0) {
      const diff = Math.abs(sampleRtt - st.lastRttMs);
      st.jitterMs = Math.round(st.jitterMs + (diff - st.jitterMs) / 4);
    }

    st.lastRttMs = sampleRtt;
    st.rttWindow.push(sampleRtt);
    if (st.rttWindow.length > WINDOW_SIZE) {
      st.rttWindow.shift();
    }

    st.lastHeartbeatAt = now;
    st.missedHeartbeats = 0;
    if (
      typeof params.clientFps === 'number' &&
      Number.isFinite(params.clientFps) &&
      params.clientFps >= 0
    ) {
      st.clientFps = Math.round(params.clientFps);
    }

    return this.toSnapshot(st);
  }

  incrementMissed(guestId: string): number {
    const st = this.stats.get(guestId);
    if (!st) return 0;
    st.missedHeartbeats += 1;
    return st.missedHeartbeats;
  }

  getSnapshot(guestId: string): NetworkMetricsSnapshot | null {
    const st = this.stats.get(guestId);
    return st ? this.toSnapshot(st) : null;
  }

  remove(guestId: string): void {
    this.stats.delete(guestId);
  }

  private toSnapshot(st: PlayerMetricsState): NetworkMetricsSnapshot {
    const avg =
      st.rttWindow.length > 0
        ? Math.round(
            st.rttWindow.reduce((sum, v) => sum + v, 0) / st.rttWindow.length,
          )
        : 0;
    const lost = Math.max(0, st.expectedCount - st.receivedCount);
    const lossRate =
      st.expectedCount > 0 ? Number((lost / st.expectedCount).toFixed(4)) : 0;

    return {
      rttMs: st.lastRttMs,
      avgRttMs: avg,
      jitterMs: st.jitterMs,
      packetLossRate: lossRate,
      lastHeartbeatAt: st.lastHeartbeatAt,
      missedHeartbeats: st.missedHeartbeats,
      clientFps: st.clientFps,
    };
  }
}
