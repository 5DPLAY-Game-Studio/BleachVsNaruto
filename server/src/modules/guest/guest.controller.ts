import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  AuthenticatedGuest,
  CurrentGuest,
} from '../../common/decorators/current-guest.decorator';
import { GuestAuthGuard } from '../../common/guards/guest-auth.guard';
import { CreateGuestDto } from './dto/create-guest.dto';
import { GuestService } from './guest.service';

@Controller('guests')
export class GuestController {
  constructor(private readonly guestService: GuestService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateGuestDto, @Req() req: Request) {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip ?? 'unknown';

    return this.guestService.createGuest(dto.displayName, ip);
  }

  @Get('me')
  @UseGuards(GuestAuthGuard)
  async me(@CurrentGuest() guest: AuthenticatedGuest) {
    return this.guestService.getProfile(guest.id);
  }

  @Delete('me')
  @UseGuards(GuestAuthGuard)
  @HttpCode(HttpStatus.OK)
  async revoke(@CurrentGuest() guest: AuthenticatedGuest) {
    await this.guestService.revokeSession(guest.tokenHash);
    return { revoked: true };
  }
}
