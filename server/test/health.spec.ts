import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ErrorCode } from '../src/common/enums/error-code.enum';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { RequestIdInterceptor } from '../src/common/interceptors/request-id.interceptor';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { RedisService } from '../src/infrastructure/redis/redis.service';
import { HealthController } from '../src/modules/health/health.controller';

describe('HealthController & Error Contract (Stage 1)', () => {
  let app: INestApplication;
  const prismaMock = { ping: jest.fn() };
  const redisMock = { ping: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: prismaMock },
        { provide: RedisService, useValue: redisMock },
      ],
    }).compile();

    // Register global providers manually because HealthModule relies on global Database/Redis modules
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(new RequestIdInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 200 OK when PostgreSQL and Redis are healthy', async () => {
    prismaMock.ping.mockResolvedValue({ status: 'up', latencyMs: 2 });
    redisMock.ping.mockResolvedValue({ status: 'up', latencyMs: 1 });

    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
    expect(res.body.dependencies.postgres.status).toBe('up');
    expect(res.body.dependencies.redis.status).toBe('up');
  });

  it('returns standard 503 error envelope when Redis is unavailable', async () => {
    prismaMock.ping.mockResolvedValue({ status: 'up', latencyMs: 2 });
    redisMock.ping.mockResolvedValue({ status: 'down', latencyMs: 5 });

    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(503);

    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: ErrorCode.SERVER_UNAVAILABLE,
        retryable: true,
      },
    });
    expect(typeof res.body.requestId).toBe('string');
  });
});
