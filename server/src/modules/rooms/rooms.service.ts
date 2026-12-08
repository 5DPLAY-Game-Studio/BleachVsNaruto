import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomBytes, randomUUID } from 'crypto';
import { AuthenticatedGuest } from '../../common/decorators/current-guest.decorator';
import { ErrorCode } from '../../common/enums/error-code.enum';
import { AppException } from '../../common/exceptions/app.exception';
import { MatchHistoryService } from '../match-history/match-history.service';
import { PresenceService } from '../presence/presence.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { RoomsRepository } from './rooms.repository';
import {
  PublicRoomDto,
  RoomDomainModel,
  toPublicRoom,
} from './room.types';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class RoomsService {
  private matchStartListener:
    | ((room: RoomDomainModel, matchId: string) => Promise<void> | void)
    | null = null;

  constructor(
    private readonly repository: RoomsRepository,
    private readonly matchHistory: MatchHistoryService,
    @Optional() private readonly presence?: PresenceService,
  ) {}

  registerMatchStartListener(
    listener: (room: RoomDomainModel, matchId: string) => Promise<void> | void,
  ): void {
    this.matchStartListener = listener;
  }

  async listRooms(): Promise<{ items: PublicRoomDto[] }> {
    const rooms = await this.repository.listActive();
    const joinable = rooms.filter((r) => r.status === 'WAITING');
    return { items: joinable.map(toPublicRoom) };
  }

  async createRoom(
    host: AuthenticatedGuest,
    dto: CreateRoomDto,
  ): Promise<PublicRoomDto> {
    // If host already belongs to a stale/previous room, leave it cleanly first
    const existingRoomId = await this.repository.findRoomIdForGuest(host.id);
    if (existingRoomId) {
      const existing = await this.repository.findById(existingRoomId);
      if (existing && existing.status === 'WAITING') {
        await this.repository.atomicLeave(existing.id, existing.code, host.id);
      } else if (existing && existing.status !== 'FINISHED') {
        throw new AppException({
          code: ErrorCode.ROOM_ALREADY_STARTED,
          message: 'You are already in an active match',
          statusCode: HttpStatus.CONFLICT,
          retryable: false,
        });
      }
    }

    let passwordHash: string | null = null;
    if (dto.visibility === 'PRIVATE') {
      if (!dto.password || dto.password.length < 4) {
        throw new AppException({
          code: ErrorCode.VALIDATION_ERROR,
          message: 'Private rooms require a password of 4 to 32 characters',
          statusCode: HttpStatus.BAD_REQUEST,
          retryable: false,
        });
      }
      passwordHash = await argon2.hash(dto.password, {
        type: argon2.argon2id,
      });
    }

    const nowIso = new Date().toISOString();
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = this.generateRoomCode();
      const room: RoomDomainModel = {
        id: randomUUID(),
        code,
        hostId: host.id,
        visibility: dto.visibility,
        passwordHash,
        status: 'WAITING',
        maxPlayers: 2,
        matchId: null,
        players: [
          {
            guestId: host.id,
            displayName: host.displayName,
            slot: 1,
            ready: false,
          },
          {
            guestId: null,
            displayName: null,
            slot: 2,
            ready: false,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const created = await this.repository.create(room);
      if (created) {
        return toPublicRoom(room);
      }
    }

    throw new AppException({
      code: ErrorCode.SERVER_UNAVAILABLE,
      message: 'Failed to allocate unique room code, please retry',
      statusCode: HttpStatus.SERVICE_UNAVAILABLE,
      retryable: true,
    });
  }

  async getRoomByCode(code: string): Promise<PublicRoomDto> {
    const room = await this.repository.findByCode(code);
    if (!room) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }
    return toPublicRoom(room);
  }

  async getRoomDomainById(roomId: string): Promise<RoomDomainModel | null> {
    return this.repository.findById(roomId);
  }

  async joinRoom(
    code: string,
    guest: AuthenticatedGuest,
    password?: string,
  ): Promise<PublicRoomDto> {
    const room = await this.repository.findByCode(code);
    if (!room) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }

    if (room.status !== 'WAITING') {
      throw new AppException({
        code: ErrorCode.ROOM_ALREADY_STARTED,
        message: 'This match has already started',
        statusCode: HttpStatus.CONFLICT,
        retryable: false,
      });
    }

    const alreadyInRoom = room.players.some((p) => p.guestId === guest.id);
    if (!alreadyInRoom && room.visibility === 'PRIVATE' && room.passwordHash) {
      const valid =
        typeof password === 'string' &&
        password.length > 0 &&
        (await argon2.verify(room.passwordHash, password).catch(() => false));
      if (!valid) {
        throw new AppException({
          code: ErrorCode.INVALID_PASSWORD,
          message: 'Incorrect room password',
          statusCode: HttpStatus.FORBIDDEN,
          retryable: false,
        });
      }
    }

    const result = await this.repository.atomicJoin(
      room.id,
      guest.id,
      guest.displayName,
    );

    if (!result.ok) {
      this.throwForLuaError(result.reason);
    }
    if ('deleted' in result) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room no longer exists',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }

    const publicRoom = toPublicRoom(result.room);
    this.presence?.broadcastRoom(
      publicRoom.roomId,
      'room:updated',
      { room: publicRoom },
    );
    return publicRoom;
  }

  async leaveRoom(
    roomId: string,
    guest: AuthenticatedGuest,
  ): Promise<{ deleted: boolean; room: PublicRoomDto | null }> {
    const room = await this.repository.findById(roomId);
    if (!room) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }

    const result = await this.repository.atomicLeave(room.id, room.code, guest.id);
    if (!result.ok) {
      this.throwForLuaError(result.reason);
    }
    if ('deleted' in result) {
      return { deleted: true, room: null };
    }
    return { deleted: false, room: toPublicRoom(result.room) };
  }

  async deleteRoom(
    roomId: string,
    guest: AuthenticatedGuest,
  ): Promise<{ deleted: true }> {
    const room = await this.repository.findById(roomId);
    if (!room) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }
    if (room.hostId !== guest.id) {
      throw new AppException({
        code: ErrorCode.NOT_ROOM_HOST,
        message: 'Only the room host can delete this room',
        statusCode: HttpStatus.FORBIDDEN,
        retryable: false,
      });
    }
    await this.repository.deleteRoom(room);
    return { deleted: true };
  }

  async setReady(
    roomId: string,
    guest: AuthenticatedGuest,
    ready: boolean,
  ): Promise<PublicRoomDto> {
    const result = await this.repository.atomicSetReady(roomId, guest.id, ready);
    if (!result.ok) {
      this.throwForLuaError(result.reason);
    }
    if ('deleted' in result) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }
    return toPublicRoom(result.room);
  }

  async startRoom(
    roomId: string,
    guest: AuthenticatedGuest,
  ): Promise<{ room: PublicRoomDto; matchId: string }> {
    const precheck = await this.repository.findById(roomId);
    if (!precheck) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }
    if (precheck.status !== 'WAITING') {
      throw new AppException({
        code: ErrorCode.ROOM_ALREADY_STARTED,
        message: 'This match has already started',
        statusCode: HttpStatus.CONFLICT,
        retryable: false,
      });
    }
    if (precheck.hostId !== guest.id) {
      throw new AppException({
        code: ErrorCode.NOT_ROOM_HOST,
        message: 'Only the room host can start the match',
        statusCode: HttpStatus.FORBIDDEN,
        retryable: false,
      });
    }

    const activePlayers = precheck.players.filter((p) => p.guestId !== null);
    if (activePlayers.length < 2 || activePlayers.some((p) => !p.ready)) {
      throw new AppException({
        code: ErrorCode.PLAYER_NOT_READY,
        message: 'Both players must be present and ready to start',
        statusCode: HttpStatus.CONFLICT,
        retryable: false,
      });
    }

    const match = await this.matchHistory.createMatch({
      roomCode: precheck.code,
      players: activePlayers.map((p) => ({
        guestId: p.guestId as string,
        playerSlot: p.slot,
      })),
    });

    const result = await this.repository.atomicStart(
      precheck.id,
      guest.id,
      match.id,
    );
    if (!result.ok) {
      this.throwForLuaError(result.reason);
    }
    if ('deleted' in result) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Room not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }

    const publicRoom = toPublicRoom(result.room);
    if (this.presence) {
      for (const p of result.room.players) {
        if (p.guestId) {
          this.presence.bindMatch(p.guestId, match.id);
        }
      }
      this.presence.broadcastRoom(
        publicRoom.roomId,
        'battle:starting',
        {
          matchId: match.id,
          room: publicRoom,
        },
        { matchId: match.id },
      );
    }

    if (this.matchStartListener) {
      await this.matchStartListener(result.room, match.id);
    }

    return {
      room: publicRoom,
      matchId: match.id,
    };
  }

  private generateRoomCode(): string {
    const bytes = randomBytes(5);
    let suffix = '';
    for (let i = 0; i < 5; i++) {
      suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return `BVN${suffix}`;
  }

  private throwForLuaError(reason: string): never {
    switch (reason) {
      case 'ROOM_NOT_FOUND':
        throw new AppException({
          code: ErrorCode.ROOM_NOT_FOUND,
          message: 'Room not found',
          statusCode: HttpStatus.NOT_FOUND,
          retryable: false,
        });
      case 'ROOM_FULL':
        throw new AppException({
          code: ErrorCode.ROOM_FULL,
          message: 'This room is already full',
          statusCode: HttpStatus.CONFLICT,
          retryable: false,
        });
      case 'ROOM_ALREADY_STARTED':
        throw new AppException({
          code: ErrorCode.ROOM_ALREADY_STARTED,
          message: 'This match has already started',
          statusCode: HttpStatus.CONFLICT,
          retryable: false,
        });
      case 'NOT_ROOM_HOST':
        throw new AppException({
          code: ErrorCode.NOT_ROOM_HOST,
          message: 'Only the room host can perform this action',
          statusCode: HttpStatus.FORBIDDEN,
          retryable: false,
        });
      case 'PLAYER_NOT_READY':
        throw new AppException({
          code: ErrorCode.PLAYER_NOT_READY,
          message: 'Both players must be present and ready',
          statusCode: HttpStatus.CONFLICT,
          retryable: false,
        });
      case 'NOT_IN_ROOM':
        throw new AppException({
          code: ErrorCode.INVALID_SESSION,
          message: 'You are not a member of this room',
          statusCode: HttpStatus.FORBIDDEN,
          retryable: false,
        });
      default:
        throw new AppException({
          code: ErrorCode.INTERNAL_ERROR,
          message: 'Unexpected room state error',
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          retryable: true,
        });
    }
  }
}
