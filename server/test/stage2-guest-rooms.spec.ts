import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ErrorCode } from '../src/common/enums/error-code.enum';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { RequestIdInterceptor } from '../src/common/interceptors/request-id.interceptor';
import { DatabaseModule } from '../src/infrastructure/database/database.module';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { RedisModule } from '../src/infrastructure/redis/redis.module';
import { RedisService } from '../src/infrastructure/redis/redis.service';
import { GuestModule } from '../src/modules/guest/guest.module';
import { MatchHistoryModule } from '../src/modules/match-history/match-history.module';
import { RoomsModule } from '../src/modules/rooms/rooms.module';
import {
  InMemoryPrismaService,
  InMemoryRedisClient,
} from './helpers/in-memory-infra';

describe('Stage 2 — Guest Auth, Rooms Lifecycle, Security & Concurrency', () => {
  let app: INestApplication;
  let redisClient: InMemoryRedisClient;
  let prisma: InMemoryPrismaService;

  beforeEach(async () => {
    redisClient = new InMemoryRedisClient();
    prisma = new InMemoryPrismaService();

    const moduleRef = await Test.createTestingModule({
      imports: [
        DatabaseModule,
        RedisModule,
        GuestModule,
        MatchHistoryModule,
        RoomsModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(RedisService)
      .useValue({
        raw: redisClient,
        ping: async () => ({ status: 'up', latencyMs: 1 }),
      })
      .compile();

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

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  async function createGuest(displayName: string, ip = '10.0.0.1') {
    const res = await request(app.getHttpServer())
      .post('/api/v1/guests')
      .set('x-forwarded-for', ip)
      .send({ displayName })
      .expect(201);
    return res.body as {
      guestId: string;
      displayName: string;
      token: string;
    };
  }

  it('creates guest, hashes token at rest, authenticates /me, and revokes session', async () => {
    const g = await createGuest('Ichigo_01');
    expect(g.guestId).toBeDefined();
    expect(g.token).toHaveLength(64);

    // Ensure raw token is NOT stored in database
    const stored = prisma.guests.get(g.guestId)!;
    expect(stored.guestTokenHash).not.toEqual(g.token);
    expect(stored.guestTokenHash).toHaveLength(64);

    const me = await request(app.getHttpServer())
      .get('/api/v1/guests/me')
      .set('Authorization', `Bearer ${g.token}`)
      .expect(200);
    expect(me.body.displayName).toBe('Ichigo_01');

    await request(app.getHttpServer())
      .delete('/api/v1/guests/me')
      .set('Authorization', `Bearer ${g.token}`)
      .expect(200);

    const afterRevoke = await request(app.getHttpServer())
      .get('/api/v1/guests/me')
      .set('Authorization', `Bearer ${g.token}`)
      .expect(401);
    expect(afterRevoke.body.error.code).toBe(ErrorCode.INVALID_SESSION);
  });

  it('rejects invalid nicknames and enforces rate limiting on guest creation', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/guests')
      .send({ displayName: 'A'.repeat(25) })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/guests')
      .send({ displayName: '<script>alert(1)</script>' })
      .expect(400);

    for (let i = 0; i < 15; i++) {
      await createGuest(`Player_${i}`, '203.0.113.9');
    }

    const throttled = await request(app.getHttpServer())
      .post('/api/v1/guests')
      .set('x-forwarded-for', '203.0.113.9')
      .send({ displayName: 'Overflow' })
      .expect(429);

    expect(throttled.body.error.code).toBe(ErrorCode.RATE_LIMITED);
    expect(throttled.body.error.retryable).toBe(true);
  });

  it('handles private room argon2id password hashing, ready flow, start, and match history', async () => {
    const host = await createGuest('Naruto');
    const challenger = await createGuest('Sasuke', '10.0.0.2');

    const created = await request(app.getHttpServer())
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${host.token}`)
      .send({ visibility: 'PRIVATE', password: 'konoha-secret', maxPlayers: 2 })
      .expect(201);

    expect(created.body.roomCode).toMatch(/^BVN[A-Z2-9]{5}$/);
    expect(created.body.hasPassword).toBe(true);
    expect(created.body.passwordHash).toBeUndefined();

    // Verify Redis stores Argon2id hash, never plaintext password
    const rawStored = redisClient.kv.get(`room:${created.body.roomId}`)!;
    expect(rawStored).not.toContain('konoha-secret');
    expect(rawStored).toContain('$argon2id$');

    // Wrong password rejected
    const badJoin = await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomCode}/join`)
      .set('Authorization', `Bearer ${challenger.token}`)
      .send({ password: 'wrong-password' })
      .expect(403);
    expect(badJoin.body.error.code).toBe(ErrorCode.INVALID_PASSWORD);

    // Correct password joins slot 2
    const joined = await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomCode}/join`)
      .set('Authorization', `Bearer ${challenger.token}`)
      .send({ password: 'konoha-secret' })
      .expect(200);
    expect(joined.body.playerCount).toBe(2);
    expect(joined.body.players[1].guestId).toBe(challenger.guestId);

    // Non-host cannot delete room
    const forbiddenDel = await request(app.getHttpServer())
      .delete(`/api/v1/rooms/${created.body.roomId}`)
      .set('Authorization', `Bearer ${challenger.token}`)
      .expect(403);
    expect(forbiddenDel.body.error.code).toBe(ErrorCode.NOT_ROOM_HOST);

    // Cannot start before both players are ready
    const notReadyStart = await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomId}/start`)
      .set('Authorization', `Bearer ${host.token}`)
      .expect(409);
    expect(notReadyStart.body.error.code).toBe(ErrorCode.PLAYER_NOT_READY);

    // Both ready
    await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomId}/ready`)
      .set('Authorization', `Bearer ${host.token}`)
      .send({ ready: true })
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomId}/ready`)
      .set('Authorization', `Bearer ${challenger.token}`)
      .send({ ready: true })
      .expect(200);

    // Host starts match
    const started = await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomId}/start`)
      .set('Authorization', `Bearer ${host.token}`)
      .expect(200);
    expect(started.body.matchId).toBeDefined();
    expect(started.body.room.status).toBe('STARTING');

    // Match history endpoints return created match
    const matchRes = await request(app.getHttpServer())
      .get(`/api/v1/matches/${started.body.matchId}`)
      .set('Authorization', `Bearer ${host.token}`)
      .expect(200);
    expect(matchRes.body.players).toHaveLength(2);

    const historyRes = await request(app.getHttpServer())
      .get('/api/v1/guests/me/matches')
      .set('Authorization', `Bearer ${challenger.token}`)
      .expect(200);
    expect(historyRes.body.items).toHaveLength(1);
    expect(historyRes.body.items[0].matchId).toBe(started.body.matchId);
  });

  it('prevents concurrent race condition when multiple guests claim slot 2 simultaneously', async () => {
    const host = await createGuest('HostPlayer', '10.0.1.1');
    const challengers = await Promise.all([
      createGuest('Joiner1', '10.0.1.2'),
      createGuest('Joiner2', '10.0.1.3'),
      createGuest('Joiner3', '10.0.1.4'),
      createGuest('Joiner4', '10.0.1.5'),
      createGuest('Joiner5', '10.0.1.6'),
    ]);

    const room = await request(app.getHttpServer())
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${host.token}`)
      .send({ visibility: 'PUBLIC' })
      .expect(201);

    const responses = await Promise.all(
      challengers.map((c) =>
        request(app.getHttpServer())
          .post(`/api/v1/rooms/${room.body.roomCode}/join`)
          .set('Authorization', `Bearer ${c.token}`)
          .send({}),
      ),
    );

    const okCount = responses.filter((r) => r.status === 200).length;
    const fullCount = responses.filter(
      (r) => r.status === 409 && r.body.error.code === ErrorCode.ROOM_FULL,
    ).length;

    expect(okCount).toBe(1);
    expect(fullCount).toBe(4);
  });

  it('migrates host on leave and deletes room when empty', async () => {
    const p1 = await createGuest('Host1', '10.0.2.1');
    const p2 = await createGuest('Guest2', '10.0.2.2');

    const created = await request(app.getHttpServer())
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${p1.token}`)
      .send({ visibility: 'PUBLIC' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomCode}/join`)
      .set('Authorization', `Bearer ${p2.token}`)
      .send({})
      .expect(200);

    // Host leaves -> p2 becomes new host
    const afterHostLeave = await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomId}/leave`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(200);
    expect(afterHostLeave.body.deleted).toBe(false);
    expect(afterHostLeave.body.room.hostId).toBe(p2.guestId);

    // Last player leaves -> room deleted
    const afterLastLeave = await request(app.getHttpServer())
      .post(`/api/v1/rooms/${created.body.roomId}/leave`)
      .set('Authorization', `Bearer ${p2.token}`)
      .expect(200);
    expect(afterLastLeave.body.deleted).toBe(true);

    // Room no longer exists
    await request(app.getHttpServer())
      .get(`/api/v1/rooms/${created.body.roomCode}`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(404);
  });
});
