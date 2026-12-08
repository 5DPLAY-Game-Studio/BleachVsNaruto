import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './infrastructure/config/env.validation';
import { DatabaseModule } from './infrastructure/database/database.module';
import { AppLoggerModule } from './infrastructure/logging/logger.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { BattleModule } from './modules/battle/battle.module';
import { GuestModule } from './modules/guest/guest.module';
import { HealthModule } from './modules/health/health.module';
import { MatchHistoryModule } from './modules/match-history/match-history.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { NetworkModule } from './modules/network/network.module';
import { PresenceModule } from './modules/presence/presence.module';
import { RoomsModule } from './modules/rooms/rooms.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    AppLoggerModule,
    DatabaseModule,
    RedisModule,
    PresenceModule,
    NetworkModule,
    MetricsModule,
    GuestModule,
    MatchHistoryModule,
    RoomsModule,
    BattleModule,
    HealthModule,
  ],
})
export class AppModule {}
