import { HttpStatus, Injectable } from '@nestjs/common';
import { ErrorCode } from '../../common/enums/error-code.enum';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../infrastructure/database/prisma.service';

export interface CreateMatchInput {
  roomCode: string;
  players: Array<{
    guestId: string;
    playerSlot: 1 | 2;
    characterId?: string;
  }>;
}

export interface FinalizeMatchInput {
  matchId: string;
  status: 'FINISHED' | 'FORFEIT' | 'DISPUTED' | 'ABORTED';
  winnerId: string | null;
  playerResults: Array<{
    guestId: string;
    characterId?: string;
    result: 'WIN' | 'LOSS' | 'DRAW' | 'FORFEIT_WIN' | 'FORFEIT_LOSS' | 'DISPUTED';
  }>;
}

@Injectable()
export class MatchHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async createMatch(input: CreateMatchInput) {
    return this.prisma.match.create({
      data: {
        roomCode: input.roomCode,
        status: 'STARTING',
        startedAt: new Date(),
        players: {
          create: input.players.map((p) => ({
            guestId: p.guestId,
            playerSlot: p.playerSlot,
            characterId: p.characterId ?? 'pending',
          })),
        },
      },
      include: {
        players: {
          include: {
            guest: {
              select: { id: true, displayName: true },
            },
          },
          orderBy: { playerSlot: 'asc' },
        },
      },
    });
  }

  async finalizeMatch(input: FinalizeMatchInput) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.match.update({
        where: { id: input.matchId },
        data: {
          status: input.status,
          winnerId: input.winnerId,
          endedAt: new Date(),
        },
      });

      for (const pr of input.playerResults) {
        await tx.matchPlayer.update({
          where: {
            matchId_guestId: {
              matchId: input.matchId,
              guestId: pr.guestId,
            },
          },
          data: {
            result: pr.result,
            ...(pr.characterId ? { characterId: pr.characterId } : {}),
          },
        });
      }

      return updated;
    });
  }

  async getMatchById(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        players: {
          include: {
            guest: {
              select: { id: true, displayName: true },
            },
          },
          orderBy: { playerSlot: 'asc' },
        },
      },
    });

    if (!match) {
      throw new AppException({
        code: ErrorCode.ROOM_NOT_FOUND,
        message: 'Match not found',
        statusCode: HttpStatus.NOT_FOUND,
        retryable: false,
      });
    }

    return {
      matchId: match.id,
      roomCode: match.roomCode,
      status: match.status,
      winnerId: match.winnerId,
      startedAt: match.startedAt?.toISOString() ?? null,
      endedAt: match.endedAt?.toISOString() ?? null,
      players: match.players.map((p) => ({
        guestId: p.guestId,
        displayName: p.guest.displayName,
        slot: p.playerSlot,
        characterId: p.characterId,
        result: p.result,
      })),
    };
  }

  async getMatchesForGuest(guestId: string, limit = 20, offset = 0) {
    const safeLimit = Math.min(Math.max(limit, 1), 50);
    const safeOffset = Math.max(offset, 0);

    const rows = await this.prisma.match.findMany({
      where: {
        players: {
          some: { guestId },
        },
      },
      include: {
        players: {
          include: {
            guest: {
              select: { id: true, displayName: true },
            },
          },
          orderBy: { playerSlot: 'asc' },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: safeLimit,
      skip: safeOffset,
    });

    return {
      items: rows.map((match) => ({
        matchId: match.id,
        roomCode: match.roomCode,
        status: match.status,
        winnerId: match.winnerId,
        startedAt: match.startedAt?.toISOString() ?? null,
        endedAt: match.endedAt?.toISOString() ?? null,
        players: match.players.map((p) => ({
          guestId: p.guestId,
          displayName: p.guest.displayName,
          slot: p.playerSlot,
          characterId: p.characterId,
          result: p.result,
        })),
      })),
      limit: safeLimit,
      offset: safeOffset,
    };
  }
}
