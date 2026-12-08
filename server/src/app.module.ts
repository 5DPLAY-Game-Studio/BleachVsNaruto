import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './infrastructure/config/env.validation';
import { DatabaseModule } from './infrastructure/database/database.module';
import { AppLoggerModule } from './infrastructure/logging/logger.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { GuestModule } from './modules/guest/guest.module';
import { HealthModule } from './modules/health/health.module';
import { MatchHistoryModule } from './modules/match-history/match-history.module';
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
    GuestModule,
    MatchHistoryModule,
    RoomsModule,
    HealthModule,
  ],
})
export class AppModule {}
