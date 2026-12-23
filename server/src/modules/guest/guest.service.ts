import { HttpStatus, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { AuthenticatedGuest } from '../../common/decorators/current-guest.decorator';
import { ErrorCode } from '../../common/enums/error-code.enum';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

const GUEST_SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours
const GUEST_CREATE_RATE_LIMIT = 15;
const GUEST_CREATE_RATE_WINDOW_SEC = 60;

export interface CreateGuestResult {
  guestId: string;
  displayName: string;
  token: string;
  expiresInSec: number;
  createdAt: string;
}

export interface GuestProfile {
  guestId: string;
  displayName: string;
  createdAt: string;
  lastSeenAt: string | null;
}

@Injectable()
export class GuestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async createGuest(
    displayName: string,
    clientIp: string,
  ): Promise<CreateGuestResult> {
    await this.enforceCreateRateLimit(clientIp);

    const sanitized = displayName.trim().slice(0, 24);
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const now = new Date();

    const guest = await this.prisma.guest.create({
      data: {
        displayName: sanitized,
        guestTokenHash: tokenHash,
        lastSeenAt: now,
      },
    });

    await this.cacheSession(tokenHash, {
      id: guest.id,
      displayName: guest.displayName,
      tokenHash,
    });

    return {
      guestId: guest.id,
      displayName: guest.displayName,
      token: rawToken,
      expiresInSec: GUEST_SESSION_TTL_SEC,
      createdAt: guest.createdAt.toISOString(),
    };
  }

  async validateToken(rawToken: string): Promise<AuthenticatedGuest | null> {
    if (!rawToken || rawToken.length < 32 || rawToken.length > 128) {
      return null;
    }

    const tokenHash = this.hashToken(rawToken);
    const sessionKey = this.sessionKey(tokenHash);
    const cached = await this.redis.raw.get(sessionKey);

    if (!cached) {
      return null;
    }

    try {
      const parsed = JSON.parse(cached) as AuthenticatedGuest;
      if (!parsed.id || !parsed.displayName) {
        return null;
      }
      await this.redis.raw.expire(sessionKey, GUEST_SESSION_TTL_SEC);
      return parsed;
    } catch {
      return null;
    }
  }

  async getProfile(guestId: string): Promise<GuestProfile> {
    const guest = await this.prisma.guest.findUnique({
      where: { id: guestId },
    });

    if (!guest) {
      throw new AppException({
        code: ErrorCode.INVALID_SESSION,
        message: 'Guest account not found',
        statusCode: HttpStatus.UNAUTHORIZED,
        retryable: false,
      });
    }

    const now = new Date();
    await this.prisma.guest.update({
      where: { id: guestId },
      data: { lastSeenAt: now },
    });

    return {
      guestId: guest.id,
      displayName: guest.displayName,
      createdAt: guest.createdAt.toISOString(),
      lastSeenAt: now.toISOString(),
    };
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.redis.raw.del(this.sessionKey(tokenHash));
  }

  private async cacheSession(
    tokenHash: string,
    payload: AuthenticatedGuest,
  ): Promise<void> {
    await this.redis.raw.set(
      this.sessionKey(tokenHash),
      JSON.stringify(payload),
      'EX',
      GUEST_SESSION_TTL_SEC,
    );
  }

  private async enforceCreateRateLimit(clientIp: string): Promise<void> {
    const key = `ratelimit:guest:create:${clientIp || 'unknown'}`;
    const count = await this.redis.raw.incr(key);
    if (count === 1) {
      await this.redis.raw.expire(key, GUEST_CREATE_RATE_WINDOW_SEC);
    }
    if (count > GUEST_CREATE_RATE_LIMIT) {
      throw new AppException({
        code: ErrorCode.RATE_LIMITED,
        message: 'Too many guest accounts created. Please wait and try again.',
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        retryable: true,
      });
    }
  }

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private sessionKey(tokenHash: string): string {
    return `guest:session:${tokenHash}`;
  }
}
