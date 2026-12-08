import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../../common/enums/error-code.enum';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check() {
    const [postgres, redis] = await Promise.all([
      this.prisma.ping(),
      this.redis.ping(),
    ]);

    const healthy = postgres.status === 'up' && redis.status === 'up';
    if (!healthy) {
      throw new AppException({
        code: ErrorCode.SERVER_UNAVAILABLE,
        message: 'One or more core dependencies are unavailable',
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        retryable: true,
      });
    }

    return {
      success: true,
      status: 'ok',
      dependencies: {
        postgres,
        redis,
      },
      uptimeSec: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
