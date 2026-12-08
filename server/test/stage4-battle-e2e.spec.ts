import { INestApplication, ValidationPipe } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import request from 'supertest';
import WebSocket from 'ws';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { RequestIdInterceptor } from '../src/common/interceptors/request-id.interceptor';
import { DatabaseModule } from '../src/infrastructure/database/database.module';
import { PrismaService } from '../src/infrastructure/database/prisma.service';
import { RedisModule } from '../src/infrastructure/redis/redis.module';
import { RedisService } from '../src/infrastructure/redis/redis.service';
import {
  CURRENT_PROTOCOL_VERSION,
  WsEnvelope,
} from '../src/infrastructure/websocket/ws-protocol';
import { BattleModule } from '../src/modules/battle/battle.module';
import { GuestModule } from '../src/modules/guest/guest.module';
import { MatchHistoryModule } from '../src/modules/match-history/match-history.module';
import { HeartbeatService } from '../src/modules/network/heartbeat.service';
import { NetworkModule } from '../src/modules/network/network.module';
import { PresenceModule } from '../src/modules/presence/presence.module';
import { RoomsModule } from '../src/modules/rooms/rooms.module';
import {
  InMemoryPrismaService,
  InMemoryRedisClient,
} from './helpers/in-memory-infra';

class BattleWsClient {
  readonly ws: WebSocket;
  readonly messages: WsEnvelope[] = [];
  private seq = 0;
  private waiters: Array<{
    predicate: (msg: WsEnvelope) => boolean;
    resolve: (msg: WsEnvelope) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  constructor(url: string, token: string) {
    this.ws = new WebSocket(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    this.ws.on('message', (data) => {
      const parsed = JSON.parse(data.toString('utf8')) as WsEnvelope;
      const idx = this.waiters.findIndex((w) => w.predicate(parsed));
      if (idx !== -1) {
        const waiter = this.waiters.splice(idx, 1)[0];
        clearTimeout(waiter.timer);
        waiter.resolve(parsed);
      } else {
        this.messages.push(parsed);
      }
    });
  }

  waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  nextMessage(
    predicate: (msg: WsEnvelope) => boolean = () => true,
    timeoutMs = 4000,
  ): Promise<WsEnvelope> {
    const idx = this.messages.findIndex(predicate);
    if (idx !== -1) {
      return Promise.resolve(this.messages.splice(idx, 1)[0]);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.timer !== timer);
        reject(new Error('Timed out waiting for WS message'));
      }, timeoutMs);
      this.waiters.push({ predicate, resolve, reject, timer });
    });
  }

  send(
    type: string,
    payload: Record<string, unknown> = {},
    meta?: { roomId?: string; matchId?: string },
  ): void {
    const msg: WsEnvelope = {
      protocolVersion: CURRENT_PROTOCOL_VERSION,
      eventId: randomUUID(),
      type,
      sequence: ++this.seq,
      timestamp: Date.now(),
      ...(meta?.roomId ? { roomId: meta.roomId } : {}),
      ...(meta?.matchId ? { matchId: meta.matchId } : {}),
      payload,
    };
    this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

describe('Stage 4 — Full 2-Client Battle Engine E2E (Lockstep, Anti-Cheat, Forfeit)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let wsBaseUrl: string;
  let redisClient: InMemoryRedisClient;
  let prisma: InMemoryPrismaService;
  const openClients: BattleWsClient[] = [];

  beforeEach(async () => {
    redisClient = new InMemoryRedisClient();
    prisma = new InMemoryPrismaService();

    const moduleRef = await Test.createTestingModule({
      imports: [
        DatabaseModule,
        RedisModule,
        PresenceModule,
        NetworkModule,
        GuestModule,
        MatchHistoryModule,
        RoomsModule,
        BattleModule,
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
    app.useWebSocketAdapter(new WsAdapter(app));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(new RequestIdInterceptor());
    app.useGlobalFilters(new GlobalExceptionFilter());

    app.get(HeartbeatService).configure({
      intervalMs: 1_000,
      lobbyTimeoutMs: 400,
      battleGraceMs: 300,
    });

    await app.listen(0);
    const addr = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsBaseUrl = `ws://127.0.0.1:${addr.port}/battle`;
  });

  afterEach(async () => {
    while (openClients.length > 0) {
      openClients.pop()?.close();
    }
    if (app) {
      await app.close();
    }
  });

  async function setupStartedMatch() {
    const p1 = (
      await request(baseUrl)
        .post('/api/v1/guests')
        .set('x-forwarded-for', '10.4.0.1')
        .send({ displayName: 'Ichigo' })
        .expect(201)
    ).body as { guestId: string; token: string };

    const p2 = (
      await request(baseUrl)
        .post('/api/v1/guests')
        .set('x-forwarded-for', '10.4.0.2')
        .send({ displayName: 'Naruto' })
        .expect(201)
    ).body as { guestId: string; token: string };

    const room = (
      await request(baseUrl)
        .post('/api/v1/rooms')
        .set('Authorization', `Bearer ${p1.token}`)
        .send({ visibility: 'PUBLIC' })
        .expect(201)
    ).body as { roomId: string; roomCode: string };

    await request(baseUrl)
      .post(`/api/v1/rooms/${room.roomCode}/join`)
      .set('Authorization', `Bearer ${p2.token}`)
      .send({})
      .expect(200);

    const ws1 = new BattleWsClient(wsBaseUrl, p1.token);
    const ws2 = new BattleWsClient(wsBaseUrl, p2.token);
    openClients.push(ws1, ws2);
    await Promise.all([ws1.waitOpen(), ws2.waitOpen()]);
    await Promise.all([
      ws1.nextMessage((m) => m.type === 'session:connected'),
      ws2.nextMessage((m) => m.type === 'session:connected'),
    ]);

    ws1.send('room:subscribe', { roomId: room.roomId });
    ws2.send('room:subscribe', { roomId: room.roomId });
    await Promise.all([
      ws1.nextMessage((m) => m.type === 'room:updated'),
      ws2.nextMessage((m) => m.type === 'room:updated'),
    ]);

    await request(baseUrl)
      .post(`/api/v1/rooms/${room.roomId}/ready`)
      .set('Authorization', `Bearer ${p1.token}`)
      .send({ ready: true })
      .expect(200);
    await request(baseUrl)
      .post(`/api/v1/rooms/${room.roomId}/ready`)
      .set('Authorization', `Bearer ${p2.token}`)
      .send({ ready: true })
      .expect(200);

    const startRes = await request(baseUrl)
      .post(`/api/v1/rooms/${room.roomId}/start`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(200);

    const matchId = startRes.body.matchId as string;

    // Both receive initial CHARACTER_SELECT battle:state
    await Promise.all([
      ws1.nextMessage(
        (m) =>
          m.type === 'battle:state' &&
          (m.payload?.state as { phase: string }).phase === 'CHARACTER_SELECT',
      ),
      ws2.nextMessage(
        (m) =>
          m.type === 'battle:state' &&
          (m.payload?.state as { phase: string }).phase === 'CHARACTER_SELECT',
      ),
    ]);

    // Character select + loading
    ws1.send(
      'battle:select',
      { fighterId: 'ichigo', assistId: 'kon', mapId: 'xianshi', locked: true },
      { matchId },
    );
    ws2.send(
      'battle:select',
      { fighterId: 'naruto', assistId: 'kon', locked: true },
      { matchId },
    );

    await Promise.all([
      ws1.nextMessage(
        (m) =>
          m.type === 'battle:state' &&
          (m.payload?.state as { phase: string }).phase === 'LOADING',
      ),
      ws2.nextMessage(
        (m) =>
          m.type === 'battle:state' &&
          (m.payload?.state as { phase: string }).phase === 'LOADING',
      ),
    ]);

    ws1.send('battle:loaded', {}, { matchId });
    ws2.send('battle:loaded', {}, { matchId });

    await Promise.all([
      ws1.nextMessage(
        (m) =>
          m.type === 'battle:state' &&
          (m.payload?.state as { phase: string }).phase === 'FIGHTING',
      ),
      ws2.nextMessage(
        (m) =>
          m.type === 'battle:state' &&
          (m.payload?.state as { phase: string }).phase === 'FIGHTING',
      ),
    ]);

    return { p1, p2, ws1, ws2, roomId: room.roomId, matchId };
  }

  it('runs a full 2-round lockstep battle and persists official winner to PostgreSQL', async () => {
    const { p1, ws1, ws2, matchId } = await setupStartedMatch();

    // Exchange lockstep inputs for tick 0
    ws1.send('battle:input', { tick: 0, inputMask: 0b0001100000 }, { matchId });
    ws2.send('battle:input', { tick: 0, inputMask: 0b0010010000 }, { matchId });

    const [t1, t2] = await Promise.all([
      ws1.nextMessage((m) => m.type === 'battle:tick'),
      ws2.nextMessage((m) => m.type === 'battle:tick'),
    ]);
    expect(t1.payload).toEqual({ tick: 0, p1Input: 96, p2Input: 144 });
    expect(t2.payload).toEqual({ tick: 0, p1Input: 96, p2Input: 144 });

    // Round 1 consensus -> P1 wins
    const r1Claim = {
      round: 1,
      winnerSlot: 1,
      isTimeOver: false,
      isDraw: false,
      p1Hp: 750,
      p2Hp: 0,
      p1Wins: 1,
      p2Wins: 0,
    };
    ws1.send('battle:round_claim', r1Claim, { matchId });
    ws2.send('battle:round_claim', r1Claim, { matchId });

    const r1Res = await ws1.nextMessage((m) => m.type === 'battle:round_result');
    expect(r1Res.payload?.nextRound).toBe(2);

    // Round 2 consensus -> P1 wins 2-0 -> match finishes
    const r2Claim = {
      round: 2,
      winnerSlot: 1,
      isTimeOver: false,
      isDraw: false,
      p1Hp: 600,
      p2Hp: 0,
      p1Wins: 2,
      p2Wins: 0,
    };
    ws1.send('battle:round_claim', r2Claim, { matchId });
    ws2.send('battle:round_claim', r2Claim, { matchId });

    const [final1, final2] = await Promise.all([
      ws1.nextMessage((m) => m.type === 'battle:result'),
      ws2.nextMessage((m) => m.type === 'battle:result'),
    ]);
    expect(final1.payload?.outcome).toBe('FINISHED');
    expect(final1.payload?.winnerGuestId).toBe(p1.guestId);
    expect(final2.payload?.winnerGuestId).toBe(p1.guestId);

    // Verify persisted in PostgreSQL via REST match endpoint
    const persisted = await request(baseUrl)
      .get(`/api/v1/matches/${matchId}`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(200);
    expect(persisted.body.status).toBe('FINISHED');
    expect(persisted.body.winnerId).toBe(p1.guestId);
    expect(persisted.body.players[0]).toMatchObject({
      characterId: 'ichigo',
      result: 'WIN',
    });
    expect(persisted.body.players[1]).toMatchObject({
      characterId: 'naruto',
      result: 'LOSS',
    });
  });

  it('rejects cheated round claims and records match as DISPUTED', async () => {
    const { p1, ws1, ws2, matchId } = await setupStartedMatch();

    ws1.send(
      'battle:round_claim',
      { round: 1, winnerSlot: 1, isTimeOver: false, isDraw: false, p1Hp: 900, p2Hp: 0 },
      { matchId },
    );
    ws2.send(
      'battle:round_claim',
      { round: 1, winnerSlot: 2, isTimeOver: false, isDraw: false, p1Hp: 0, p2Hp: 900 },
      { matchId },
    );

    const res = await ws1.nextMessage((m) => m.type === 'battle:result');
    expect(res.payload?.outcome).toBe('DISPUTED');
    expect(res.payload?.winnerGuestId).toBeNull();

    const persisted = await request(baseUrl)
      .get(`/api/v1/matches/${matchId}`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(200);
    expect(persisted.body.status).toBe('DISPUTED');
    expect(persisted.body.winnerId).toBeNull();
  });

  it('awards authoritative FORFEIT win when opponent disconnects past grace period', async () => {
    const { p1, ws1, ws2, matchId } = await setupStartedMatch();

    ws2.close();
    await ws1.nextMessage((m) => m.type === 'connection:warning');

    // Grace period configured to 300ms in test -> P1 receives FORFEIT win
    const forfeitResult = await ws1.nextMessage(
      (m) => m.type === 'battle:result',
      3000,
    );
    expect(forfeitResult.payload?.outcome).toBe('FORFEIT');
    expect(forfeitResult.payload?.winnerGuestId).toBe(p1.guestId);

    const persisted = await request(baseUrl)
      .get(`/api/v1/matches/${matchId}`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(200);
    expect(persisted.body.status).toBe('FORFEIT');
    expect(persisted.body.players[0].result).toBe('FORFEIT_WIN');
    expect(persisted.body.players[1].result).toBe('FORFEIT_LOSS');
  });
});
