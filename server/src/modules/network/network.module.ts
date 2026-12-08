import { Module } from '@nestjs/common';
import { HeartbeatService } from './heartbeat.service';
import { NetworkMetricsService } from './network-metrics.service';

@Module({
  providers: [NetworkMetricsService, HeartbeatService],
  exports: [NetworkMetricsService, HeartbeatService],
})
export class NetworkModule {}
