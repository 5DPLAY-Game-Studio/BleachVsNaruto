import { Module } from '@nestjs/common';
import { MatchHistoryModule } from '../match-history/match-history.module';
import { NetworkModule } from '../network/network.module';
import { RoomsModule } from '../rooms/rooms.module';
import { BattleGateway } from './battle.gateway';
import { BattleService } from './battle.service';

@Module({
  imports: [RoomsModule, NetworkModule, MatchHistoryModule],
  providers: [BattleGateway, BattleService],
  exports: [BattleGateway, BattleService],
})
export class BattleModule {}
