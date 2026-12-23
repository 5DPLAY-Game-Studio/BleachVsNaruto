import { Injectable } from '@nestjs/common';
import {
  collectDefaultMetrics,
  Counter,
  Gauge,
  Histogram,
  Registry,
} from 'prom-client';

@Injectable()
export class MetricsService {
  readonly registry = new Registry();

  readonly activeWsConnections: Gauge;
  readonly activeBattles: Gauge;
  readonly wsDisconnects: Counter<'reason'>;
  readonly reconnectSuccess: Counter;
  readonly matchesCompleted: Counter<'outcome'>;
  readonly battleTickProcessingMs: Histogram;
  readonly playerRttMs: Histogram;

  constructor() {
    collectDefaultMetrics({ register: this.registry });

    this.activeWsConnections = new Gauge({
      name: 'bvn_active_ws_connections',
      help: 'Current number of authenticated WebSocket connections',
      registers: [this.registry],
    });

    this.activeBattles = new Gauge({
      name: 'bvn_active_battles',
      help: 'Current number of active 1v1 online battle sessions',
      registers: [this.registry],
    });

    this.wsDisconnects = new Counter({
      name: 'bvn_ws_disconnects_total',
      help: 'Total WebSocket disconnect events by reason',
      labelNames: ['reason'],
      registers: [this.registry],
    });

    this.reconnectSuccess = new Counter({
      name: 'bvn_reconnect_success_total',
      help: 'Total successful session:resume reconnections',
      registers: [this.registry],
    });

    this.matchesCompleted = new Counter({
      name: 'bvn_matches_completed_total',
      help: 'Total completed online matches by outcome',
      labelNames: ['outcome'],
      registers: [this.registry],
    });

    this.battleTickProcessingMs = new Histogram({
      name: 'bvn_battle_tick_processing_ms',
      help: 'Server processing duration per lockstep input handling in ms',
      buckets: [0.5, 1, 2, 5, 10, 20, 50, 100],
      registers: [this.registry],
    });

    this.playerRttMs = new Histogram({
      name: 'bvn_player_rtt_ms',
      help: 'Observed player RTT in milliseconds',
      buckets: [10, 25, 50, 80, 120, 200, 350, 500],
      registers: [this.registry],
    });
  }

  async scrape(): Promise<string> {
    return this.registry.metrics();
  }
}
