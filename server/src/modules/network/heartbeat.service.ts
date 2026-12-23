import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { NetworkMetricsService } from './network-metrics.service';

export interface HeartbeatPolicy {
  intervalMs: number;
  suspectMissedCount: number;
  lobbyTimeoutMs: number;
  battleGraceMs: number;
}

export const DEFAULT_HEARTBEAT_POLICY: HeartbeatPolicy = {
  intervalMs: 1_000,
  suspectMissedCount: 3,
  lobbyTimeoutMs: 15_000,
  battleGraceMs: 30_000,
};

export interface HeartbeatCallbacks {
  getTrackedGuests: () => Array<{ guestId: string; inBattle: boolean }>;
  onSuspect: (guestId: string, missedCount: number) => void;
  onTimeout: (guestId: string) => void;
}

@Injectable()
export class HeartbeatService implements OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private policy: HeartbeatPolicy = { ...DEFAULT_HEARTBEAT_POLICY };

  constructor(private readonly metrics: NetworkMetricsService) {}

  getPolicy(): HeartbeatPolicy {
    return this.policy;
  }

  configure(overrides: Partial<HeartbeatPolicy>): void {
    this.policy = { ...this.policy, ...overrides };
  }

  startWatchdog(callbacks: HeartbeatCallbacks): void {
    this.stopWatchdog();
    this.timer = setInterval(() => {
      this.tick(callbacks);
    }, this.policy.intervalMs);
    this.timer.unref();
  }

  stopWatchdog(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  tick(callbacks: HeartbeatCallbacks, now = Date.now()): void {
    const tracked = callbacks.getTrackedGuests();
    for (const item of tracked) {
      const snap = this.metrics.getSnapshot(item.guestId);
      if (!snap) continue;

      const elapsed = now - snap.lastHeartbeatAt;
      const timeoutMs = item.inBattle
        ? this.policy.battleGraceMs
        : this.policy.lobbyTimeoutMs;

      if (elapsed >= timeoutMs) {
        callbacks.onTimeout(item.guestId);
        continue;
      }

      if (elapsed >= this.policy.intervalMs * 1.5) {
        const missed = this.metrics.incrementMissed(item.guestId);
        if (missed === this.policy.suspectMissedCount) {
          callbacks.onSuspect(item.guestId, missed);
        }
      }
    }
  }

  onModuleDestroy(): void {
    this.stopWatchdog();
  }
}
