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
import { MetricsModule } from '../src/modules/metrics/metrics.module';
import { HeartbeatService } from '../src/modules/network/heartbeat.service';
import { NetworkModule } from '../src/modules/network/network.module';
import { PresenceModule } from '../src/modules/presence/presence.module';
import { RoomsModule } from '../src/modules/rooms/rooms.module';
import {
  InMemoryPrismaService,
  InMemoryRedisClient,
} from './helpers/in-memory-infra';

class FaultWsClient {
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
        const w = this.waiters.splice(idx, 1)[0];
        clearTimeout(w.timer);
        w.resolve(parsed);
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
    timeoutMs = 5000,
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

describe('Stage 7 — Reliability, Fault Simulation, Multi-Room Concurrency & Prometheus Metrics', () => {
  let app: INestApplication;
  let baseUrl: string;
  let wsBaseUrl: string;
  let redisClient: InMemoryRedisClient;
  let prisma: InMemoryPrismaService;
  const openClients: FaultWsClient[] = [];

  beforeEach(async () => {
    redisClient = new InMemoryRedisClient();
    prisma = new InMemoryPrismaService();

    const moduleRef = await Test.createTestingModule({
      imports: [
        DatabaseModule,
        RedisModule,
        PresenceModule,
        NetworkModule,
        MetricsModule,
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
      lobbyTimeoutMs: 5_000,
      battleGraceMs: 5_000,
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

  async function spinUpBattle(idx: number) {
    const p1 = (
      await request(baseUrl)
        .post('/api/v1/guests')
        .set('x-forwarded-for', `10.7.${idx}.1`)
        .send({ displayName: `P1_${idx}` })
        .expect(201)
    ).body as { guestId: string; token: string };

    const p2 = (
      await request(baseUrl)
        .post('/api/v1/guests')
        .set('x-forwarded-for', `10.7.${idx}.2`)
        .send({ displayName: `P2_${idx}` })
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

    const ws1 = new FaultWsClient(wsBaseUrl, p1.token);
    const ws2 = new FaultWsClient(wsBaseUrl, p2.token);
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

    const started = await request(baseUrl)
      .post(`/api/v1/rooms/${room.roomId}/start`)
      .set('Authorization', `Bearer ${p1.token}`)
      .expect(200);
    const matchId = started.body.matchId as string;

    await Promise.all([
      ws1.nextMessage((m) => m.type === 'battle:state'),
      ws2.nextMessage((m) => m.type === 'battle:state'),
    ]);

    ws1.send('battle:select', { fighterId: 'ichigo', locked: true }, { matchId });
    ws2.send('battle:select', { fighterId: 'naruto', locked: true }, { matchId });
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

  it('recovers mid-battle disconnect with missed-tick replay and exposes Prometheus metrics', async () => {
    const { p2, ws1, ws2, matchId } = await spinUpBattle(1);

    // Send heartbeat to populate RTT histogram
    ws1.send('network:heartbeat', { clientSentAt: Date.now(), lastRttMs: 42, clientFps: 30 }, { matchId });
    await ws1.nextMessage((m) => m.type === 'network:pong');

    // Run ticks 0 and 1 with jitter/out-of-order inputs
    ws1.send('battle:input', { tick: 1, inputMask: 11 }, { matchId });
    ws2.send('battle:input', { tick: 0, inputMask: 20 }, { matchId });
    ws1.send('battle:input', { tick: 0, inputMask: 10 }, { matchId });
    ws2.send('battle:input', { tick: 1, inputMask: 21 }, { matchId });

    await ws1.nextMessage((m) => m.type === 'battle:tick' && m.payload?.tick === 0);
    await ws1.nextMessage((m) => m.type === 'battle:tick' && m.payload?.tick === 1);
    await ws2.nextMessage((m) => m.type === 'battle:tick' && m.payload?.tick === 0);
    await ws2.nextMessage((m) => m.type === 'battle:tick' && m.payload?.tick === 1);

    // Simulate P2 sudden network drop mid-fight
    ws2.close();
    await ws1.nextMessage((m) => m.type === 'connection:warning');

    // P1 keeps submitting tick 2 while P2 is reconnecting
    ws1.send('battle:input', { tick: 2, inputMask: 12 }, { matchId });

    // P2 reconnects within grace window and asks for missed ticks after tick 0
    const ws2Back = new FaultWsClient(wsBaseUrl, p2.token);
    openClients.push(ws2Back);
    await ws2Back.waitOpen();
    await ws2Back.nextMessage((m) => m.type === 'session:connected');

    ws2Back.send('session:resume', { lastAckTick: 0 }, { matchId });
    const restored = await ws2Back.nextMessage((m) => m.type === 'session:restored');
    expect(restored.payload?.restored).toBe(true);
    const battleSnap = restored.payload?.battle as { missedTicks: Array<{ tick: number }> };
    expect(battleSnap.missedTicks.map((t) => t.tick)).toEqual([1]);

    // P2 submits tick 2 -> lockstep resumes smoothly for both!
    ws2Back.send('battle:input', { tick: 2, inputMask: 22 }, { matchId });
    const [t2p1, t2p2] = await Promise.all([
      ws1.nextMessage((m) => m.type === 'battle:tick' && m.payload?.tick === 2),
      ws2Back.nextMessage((m) => m.type === 'battle:tick' && m.payload?.tick === 2),
    ]);
    expect(t2p1.payload).toEqual({ tick: 2, p1Input: 12, p2Input: 22 });
    expect(t2p2.payload).toEqual({ tick: 2, p1Input: 12, p2Input: 22 });

    // Scrape /api/v1/metrics and verify core Prometheus metrics are populated
    const metricsRes = await request(baseUrl).get('/api/v1/metrics').expect(200);
    expect(metricsRes.text).toContain('bvn_active_ws_connections');
    expect(metricsRes.text).toContain('bvn_active_battles 1');
    expect(metricsRes.text).toContain('bvn_reconnect_success_total 1');
    expect(metricsRes.text).toContain('bvn_battle_tick_processing_ms_count');
    expect(metricsRes.text).toContain('bvn_player_rtt_ms_count 1');
  });

  it('isolates 5 simultaneous 1v1 battles with zero cross-room tick leakage', async () => {
    const battles = await Promise.all([
      spinUpBattle(10),
      spinUpBattle(11),
      spinUpBattle(12),
      spinUpBattle(13),
      spinUpBattle(14),
    ]);

    // Each battle sends unique input masks matching its index
    await Promise.all(
      battles.map(async (b, i) => {
        const p1Mask = 100 + i;
        const p2Mask = 200 + i;
        b.ws1.send('battle:input', { tick: 0, inputMask: p1Mask }, { matchId: b.matchId });
        b.ws2.send('battle:input', { tick: 0, inputMask: p2Mask }, { matchId: b.matchId });

        const [t1, t2] = await Promise.all([
          b.ws1.nextMessage((m) => m.type === 'battle:tick'),
          b.ws2.nextMessage((m) => m.type === 'battle:tick'),
        ]);

        expect(t1.matchId).toBe(b.matchId);
        expect(t1.payload).toEqual({ tick: 0, p1Input: p1Mask, p2Input: p2Mask });
        expect(t2.payload).toEqual({ tick: 0, p1Input: p1Mask, p2Input: p2Mask });
      }),
    );
  });
});
