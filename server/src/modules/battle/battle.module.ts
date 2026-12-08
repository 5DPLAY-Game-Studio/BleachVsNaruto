import { Module } from '@nestjs/common';
import { MatchHistoryModule } from '../match-history/match-history.module';
import { NetworkModule } from '../network/network.module';
import { RoomsModule } from '../rooms/rooms.module';
import { BattleGateway } from './battle.gateway';

@Module({
  imports: [RoomsModule, NetworkModule, MatchHistoryModule],
  providers: [BattleGateway],
  exports: [BattleGateway],
})
export class BattleModule {}
