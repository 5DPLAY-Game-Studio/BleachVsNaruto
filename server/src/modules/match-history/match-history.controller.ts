import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import {
  AuthenticatedGuest,
  CurrentGuest,
} from '../../common/decorators/current-guest.decorator';
import { GuestAuthGuard } from '../../common/guards/guest-auth.guard';
import { MatchHistoryService } from './match-history.service';

@Controller()
@UseGuards(GuestAuthGuard)
export class MatchHistoryController {
  constructor(private readonly matchHistoryService: MatchHistoryService) {}

  @Get('matches/:id')
  async getMatch(@Param('id', ParseUUIDPipe) id: string) {
    return this.matchHistoryService.getMatchById(id);
  }

  @Get('guests/me/matches')
  async myMatches(
    @CurrentGuest() guest: AuthenticatedGuest,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.matchHistoryService.getMatchesForGuest(
      guest.id,
      limit ? Number(limit) : 20,
      offset ? Number(offset) : 0,
    );
  }
}
