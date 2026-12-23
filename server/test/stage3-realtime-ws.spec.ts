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

class TestWsClient {
  readonly ws: WebSocket;
  readonly messages: WsEnvelope[] = [];
  private seq = 0;
  private waiters: Array<{
    predicate: (msg: WsEnvelope) => boolean;
    resolve: (msg: WsEnvelope) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];
  closedCode: number | null = null;
  private closeResolvers: Array<(code: number) => void> = [];

  constructor(url: string, headers?: Record<string, string>) {
    this.ws = new WebSocket(url, { headers });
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
    this.ws.on('close', (code) => {
      this.closedCode = code;
      for (const r of this.closeResolvers) r(code);
      this.closeResolvers = [];
    });
  }

  waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  waitClose(timeoutMs = 3000): Promise<number> {
    if (this.closedCode !== null) return Promise.resolve(this.closedCode);
    return new Promise((resolve, reject) => {
      const t = setTimeout(
        () => reject(new Error('Timed out waiting for WS close')),
        timeoutMs,
      );
      this.closeResolvers.push((code) => {
        clearTimeout(t);
        resolve(code);
      });
    });
  }

  nextMessage(
    predicate: (msg: WsEnvelope) => boolean = () => true,
    timeoutMs = 3000,
  ): Promise<WsEnvelope> {
    const existingIdx = this.messages.findIndex(predicate);
    if (existingIdx !== -1) {
      return Promise.resolve(this.messages.splice(existingIdx, 1)[0]);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.timer !== timer);
        reject(new Error('Timed out waiting for matching WS message'));
      }, timeoutMs);
      this.waiters.push({ predicate, resolve, reject, timer });
    });
  }

  sendEnvelope(
    type: string,
    payload: Record<string, unknown> = {},
    opts?: {
      eventId?: string;
      protocolVersion?: number;
      roomId?: string;
      matchId?: string;
      sequence?: number;
    },
  ): string {
    const eventId = opts?.eventId ?? randomUUID();
    const seq = opts?.sequence ?? ++this.seq;
    const msg: WsEnvelope = {
      protocolVersion: opts?.protocolVersion ?? CURRENT_PROTOCOL_VERSION,
      eventId,
      type,
      sequence: seq,
      timestamp: Date.now(),
      ...(opts?.roomId ? { roomId: opts.roomId } : {}),
      ...(opts?.matchId ? { matchId: opts.matchId } : {}),
      payload,
    };
    this.ws.send(JSON.stringify(msg));
    return eventId;
  }

  close(): void {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

describe('Stage 3 — Realtime RFC 6455 WebSocket Gateway, Presence & Reconnect', () => {
  let app: INestApplication;
  let baseUrl: string;
  let wsBaseUrl: string;
  let redisClient: InMemoryRedisClient;
  let prisma: InMemoryPrismaService;
  const openClients: TestWsClient[] = [];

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

    // Keep grace/heartbeat policy snappy for test determinism
    const hb = app.get(HeartbeatService);
    hb.configure({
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

  function connectWs(token?: string): TestWsClient {
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    const c = new TestWsClient(wsBaseUrl, headers);
    openClients.push(c);
    return c;
  }

  async function createGuest(name: string, ip: string) {
    const res = await request(baseUrl)
      .post('/api/v1/guests')
      .set('x-forwarded-for', ip)
      .send({ displayName: name })
      .expect(201);
    return res.body as { guestId: string; displayName: string; token: string };
  }

  it('rejects unauthenticated WS connections with close code 4001', async () => {
    const client = connectWs();
    const errMsg = await client.nextMessage((m) => m.type === 'error');
    expect(errMsg.payload?.code).toBe('INVALID_SESSION');
    const code = await client.waitClose();
    expect(code).toBe(4001);
  });

  it('validates protocolVersion, deduplicates eventId, and answers network:heartbeat with pong', async () => {
    const g = await createGuest('Ichigo', '10.1.0.1');
    const client = connectWs(g.token);
    await client.waitOpen();
    const connected = await client.nextMessage(
      (m) => m.type === 'session:connected',
    );
    expect(connected.payload?.guestId).toBe(g.guestId);

    // Wrong protocolVersion -> PROTOCOL_VERSION_MISMATCH
    client.sendEnvelope('network:heartbeat', {}, { protocolVersion: 99 });
    const badVer = await client.nextMessage((m) => m.type === 'error');
    expect(badVer.payload?.code).toBe('PROTOCOL_VERSION_MISMATCH');

    // Valid heartbeat + duplicate eventId check
    const sentAt = Date.now();
    const hbId = client.sendEnvelope('network:heartbeat', {
      clientSentAt: sentAt,
      lastRttMs: 28,
      clientFps: 30,
    });
    const pong = await client.nextMessage((m) => m.type === 'network:pong');
    expect(pong.payload?.clientSentAt).toBe(sentAt);
    expect((pong.payload?.metrics as { rttMs: number }).rttMs).toBe(28);

    // Send exact same eventId again -> deduplicated (no second pong)
    client.sendEnvelope('network:heartbeat', { clientSentAt: sentAt }, { eventId: hbId });
    await new Promise((r) => setTimeout(r, 150));
    expect(client.messages.filter((m) => m.type === 'network:pong')).toHaveLength(0);
  });

  it('broadcasts room updates, enforces single session ownership, and recovers disconnected sessions within grace period', async () => {
    const p1 = await createGuest('Naruto', '10.1.1.1');
    const p2 = await createGuest('Sasuke', '10.1.1.2');

    // Create & join room over REST
    const roomRes = await request(baseUrl)
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${p1.token}`)
      .send({ visibility: 'PUBLIC' })
      .expect(201);
    const roomId = roomRes.body.roomId as string;
    const roomCode = roomRes.body.roomCode as string;

    await request(baseUrl)
      .post(`/api/v1/rooms/${roomCode}/join`)
      .set('Authorization', `Bearer ${p2.token}`)
      .send({})
      .expect(200);

    // Both connect via RFC 6455 WS and subscribe
    const ws1 = connectWs(p1.token);
    const ws2 = connectWs(p2.token);
    await Promise.all([ws1.waitOpen(), ws2.waitOpen()]);
    await Promise.all([
      ws1.nextMessage((m) => m.type === 'session:connected'),
      ws2.nextMessage((m) => m.type === 'session:connected'),
    ]);

    ws1.sendEnvelope('room:subscribe', { roomId });
    await ws1.nextMessage((m) => m.type === 'room:updated');

    ws2.sendEnvelope('room:subscribe', { roomId });
    await ws2.nextMessage((m) => m.type === 'room:updated');
    const p2JoinedEvt = await ws1.nextMessage((m) => m.type === 'player:joined');
    expect(p2JoinedEvt.payload?.guestId).toBe(p2.guestId);

    // P2 toggles ready -> P1 receives room:updated
    ws2.sendEnvelope('player:ready', { ready: true }, { roomId });
    const readyUpdate = await ws1.nextMessage((m) => m.type === 'room:updated');
    const players = (readyUpdate.payload?.room as { players: Array<{ guestId: string; ready: boolean }> }).players;
    expect(players.find((p) => p.guestId === p2.guestId)?.ready).toBe(true);

    // Single session ownership: P1 opens a duplicate socket -> old ws1 closed with 4002
    const ws1New = connectWs(p1.token);
    await ws1New.waitOpen();
    await ws1New.nextMessage((m) => m.type === 'session:connected');
    expect(await ws1.waitClose()).toBe(4002);

    // P2 disconnects -> P1 receives connection:warning
    ws2.close();
    const warn = await ws1New.nextMessage(
      (m) => m.type === 'connection:warning',
    );
    expect(warn.payload?.guestId).toBe(p2.guestId);
    expect(warn.payload?.reason).toBe('PLAYER_DISCONNECTED');

    // While P2 is disconnected, P1 toggles ready (this event should be buffered for P2!)
    ws1New.sendEnvelope('player:ready', { ready: true }, { roomId });
    await ws1New.nextMessage((m) => m.type === 'room:updated');

    // P2 reconnects and sends session:resume within grace window
    const ws2Reconnected = connectWs(p2.token);
    await ws2Reconnected.waitOpen();
    const reconnectedBanner = await ws2Reconnected.nextMessage(
      (m) => m.type === 'session:connected',
    );
    expect(reconnectedBanner.payload?.canResume).toBe(true);

    ws2Reconnected.sendEnvelope('session:resume', {});
    const restored = await ws2Reconnected.nextMessage(
      (m) => m.type === 'session:restored',
    );
    expect(restored.payload?.restored).toBe(true);
    expect((restored.payload?.missedEvents as WsEnvelope[]).length).toBeGreaterThanOrEqual(1);

    // P1 is notified opponent restored
    const opponentRestored = await ws1New.nextMessage(
      (m) => m.type === 'connection:restored',
    );
    expect(opponentRestored.payload?.guestId).toBe(p2.guestId);
  });
});
