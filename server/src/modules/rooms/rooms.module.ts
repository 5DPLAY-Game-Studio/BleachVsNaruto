import { Module } from '@nestjs/common';
import { MatchHistoryModule } from '../match-history/match-history.module';
import { RoomsController } from './rooms.controller';
import { RoomsRepository } from './rooms.repository';
import { RoomsService } from './rooms.service';

@Module({
  imports: [MatchHistoryModule],
  controllers: [RoomsController],
  providers: [RoomsRepository, RoomsService],
  exports: [RoomsService, RoomsRepository],
})
export class RoomsModule {}
