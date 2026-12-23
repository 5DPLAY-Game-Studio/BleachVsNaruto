import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedGuest,
  CurrentGuest,
} from '../../common/decorators/current-guest.decorator';
import { GuestAuthGuard } from '../../common/guards/guest-auth.guard';
import { CreateRoomDto } from './dto/create-room.dto';
import { JoinRoomDto } from './dto/join-room.dto';
import { ReadyRoomDto } from './dto/ready-room.dto';
import { RoomsService } from './rooms.service';

@Controller('rooms')
@UseGuards(GuestAuthGuard)
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get()
  async list() {
    return this.roomsService.listRooms();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentGuest() guest: AuthenticatedGuest,
    @Body() dto: CreateRoomDto,
  ) {
    return this.roomsService.createRoom(guest, dto);
  }

  @Get(':code')
  async getByCode(@Param('code') code: string) {
    return this.roomsService.getRoomByCode(code);
  }

  @Post(':code/join')
  @HttpCode(HttpStatus.OK)
  async join(
    @Param('code') code: string,
    @CurrentGuest() guest: AuthenticatedGuest,
    @Body() dto: JoinRoomDto,
  ) {
    return this.roomsService.joinRoom(code, guest, dto.password);
  }

  @Post(':id/leave')
  @HttpCode(HttpStatus.OK)
  async leave(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentGuest() guest: AuthenticatedGuest,
  ) {
    return this.roomsService.leaveRoom(id, guest);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentGuest() guest: AuthenticatedGuest,
  ) {
    return this.roomsService.deleteRoom(id, guest);
  }

  @Post(':id/ready')
  @HttpCode(HttpStatus.OK)
  async setReady(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentGuest() guest: AuthenticatedGuest,
    @Body() dto: ReadyRoomDto,
  ) {
    return this.roomsService.setReady(id, guest, dto.ready);
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  async start(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentGuest() guest: AuthenticatedGuest,
  ) {
    return this.roomsService.startRoom(id, guest);
  }
}
