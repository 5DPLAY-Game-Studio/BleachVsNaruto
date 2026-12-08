import { randomUUID } from 'crypto';
import type { RoomDomainModel } from '../../src/modules/rooms/room.types';

/**
 * Deterministic in-memory Redis double that executes the exact same
 * single-threaded atomic semantics as our Redis Lua scripts for offline/CI tests.
 */
export class InMemoryRedisClient {
  readonly kv = new Map<string, string>();
  readonly sets = new Map<string, Set<string>>();

  async ping(): Promise<string> {
    return 'PONG';
  }

  async get(key: string): Promise<string | null> {
    return this.kv.get(key) ?? null;
  }

  async mget(...keys: string[]): Promise<Array<string | null>> {
    return keys.map((k) => this.kv.get(k) ?? null);
  }

  async set(
    key: string,
    value: string,
    ...args: Array<string | number>
  ): Promise<'OK' | null> {
    const hasNx = args.includes('NX');
    if (hasNx && this.kv.has(key)) {
      return null;
    }
    this.kv.set(key, value);
    return 'OK';
  }

  async del(...keys: string[]): Promise<number> {
    let removed = 0;
    for (const k of keys) {
      if (this.kv.delete(k)) {
        removed++;
      }
    }
    return removed;
  }

  async incr(key: string): Promise<number> {
    const next = Number(this.kv.get(key) ?? '0') + 1;
    this.kv.set(key, String(next));
    return next;
  }

  async expire(_key: string, _ttl: number): Promise<number> {
    return 1;
  }

  async sadd(key: string, ...members: string[]): Promise<number> {
    let set = this.sets.get(key);
    if (!set) {
      set = new Set<string>();
      this.sets.set(key, set);
    }
    let added = 0;
    for (const m of members) {
      if (!set.has(m)) {
        set.add(m);
        added++;
      }
    }
    return added;
  }

  async srem(key: string, ...members: string[]): Promise<number> {
    const set = this.sets.get(key);
    if (!set) {
      return 0;
    }
    let removed = 0;
    for (const m of members) {
      if (set.delete(m)) {
        removed++;
      }
    }
    return removed;
  }

  async smembers(key: string): Promise<string[]> {
    return Array.from(this.sets.get(key) ?? []);
  }

  pipeline() {
    const ops: Array<() => Promise<unknown>> = [];
    const self = this;
    const pipe = {
      set(key: string, value: string, ...args: Array<string | number>) {
        ops.push(() => self.set(key, value, ...args));
        return pipe;
      },
      del(...keys: string[]) {
        ops.push(() => self.del(...keys));
        return pipe;
      },
      sadd(key: string, ...members: string[]) {
        ops.push(() => self.sadd(key, ...members));
        return pipe;
      },
      srem(key: string, ...members: string[]) {
        ops.push(() => self.srem(key, ...members));
        return pipe;
      },
      async exec() {
        const results: Array<[null, unknown]> = [];
        for (const op of ops) {
          results.push([null, await op()]);
        }
        return results;
      },
    };
    return pipe;
  }

  // Synchronous execution mirrors Redis single-threaded Lua atomicity
  async eval(
    script: string,
    numKeys: number,
    ...rest: string[]
  ): Promise<string> {
    const keys = rest.slice(0, numKeys);
    const argv = rest.slice(numKeys);

    if (script.includes('Claim first empty slot')) {
      const [roomKey, guestRoomKey] = keys;
      const [guestId, displayName, nowIso] = argv;
      const raw = this.kv.get(roomKey);
      if (!raw) return 'ERR:ROOM_NOT_FOUND';
      const room = JSON.parse(raw) as RoomDomainModel;
      if (room.status !== 'WAITING') return 'ERR:ROOM_ALREADY_STARTED';

      for (const p of room.players) {
        if (p.guestId === guestId) {
          p.displayName = displayName;
          room.updatedAt = nowIso;
          const encoded = JSON.stringify(room);
          this.kv.set(roomKey, encoded);
          this.kv.set(guestRoomKey, room.id);
          return `OK:${encoded}`;
        }
      }

      const openSlot = room.players.find((p) => p.guestId === null);
      if (!openSlot) return 'ERR:ROOM_FULL';
      openSlot.guestId = guestId;
      openSlot.displayName = displayName;
      openSlot.ready = false;
      room.updatedAt = nowIso;
      const encoded = JSON.stringify(room);
      this.kv.set(roomKey, encoded);
      this.kv.set(guestRoomKey, room.id);
      return `OK:${encoded}`;
    }

    if (script.includes('local readyBool')) {
      const [roomKey] = keys;
      const [guestId, readyStr, nowIso] = argv;
      const raw = this.kv.get(roomKey);
      if (!raw) return 'ERR:ROOM_NOT_FOUND';
      const room = JSON.parse(raw) as RoomDomainModel;
      if (room.status !== 'WAITING') return 'ERR:ROOM_ALREADY_STARTED';

      const slot = room.players.find((p) => p.guestId === guestId);
      if (!slot) return 'ERR:NOT_IN_ROOM';
      slot.ready = readyStr === 'true';
      room.updatedAt = nowIso;
      const encoded = JSON.stringify(room);
      this.kv.set(roomKey, encoded);
      return `OK:${encoded}`;
    }

    if (script.includes('local remainingHost')) {
      const [roomKey, codeKey, indexKey, guestRoomKey] = keys;
      const [guestId, nowIso] = argv;
      const raw = this.kv.get(roomKey);
      if (!raw) {
        this.kv.delete(guestRoomKey);
        return 'ERR:ROOM_NOT_FOUND';
      }
      const room = JSON.parse(raw) as RoomDomainModel;
      const slot = room.players.find((p) => p.guestId === guestId);
      if (!slot) return 'ERR:NOT_IN_ROOM';

      slot.guestId = null;
      slot.displayName = null;
      slot.ready = false;
      this.kv.delete(guestRoomKey);

      const remaining = room.players.filter((p) => p.guestId !== null);
      if (remaining.length === 0) {
        this.kv.delete(roomKey);
        this.kv.delete(codeKey);
        this.sets.get(indexKey)?.delete(room.id);
        return 'DELETED';
      }

      if (room.hostId === guestId) {
        room.hostId = remaining[0].guestId as string;
      }
      room.updatedAt = nowIso;
      const encoded = JSON.stringify(room);
      this.kv.set(roomKey, encoded);
      return `OK:${encoded}`;
    }

    if (script.includes("room.status = 'STARTING'")) {
      const [roomKey] = keys;
      const [guestId, matchId, nowIso] = argv;
      const raw = this.kv.get(roomKey);
      if (!raw) return 'ERR:ROOM_NOT_FOUND';
      const room = JSON.parse(raw) as RoomDomainModel;
      if (room.status !== 'WAITING') return 'ERR:ROOM_ALREADY_STARTED';
      if (room.hostId !== guestId) return 'ERR:NOT_ROOM_HOST';

      const active = room.players.filter((p) => p.guestId !== null);
      if (active.length < 2 || active.some((p) => !p.ready)) {
        return 'ERR:PLAYER_NOT_READY';
      }

      room.status = 'STARTING';
      room.matchId = matchId;
      room.updatedAt = nowIso;
      const encoded = JSON.stringify(room);
      this.kv.set(roomKey, encoded);
      return `OK:${encoded}`;
    }

    throw new Error('Unknown Lua script in InMemoryRedisClient');
  }
}

interface StoredGuest {
  id: string;
  displayName: string;
  guestTokenHash: string;
  createdAt: Date;
  lastSeenAt: Date | null;
}

interface StoredMatchPlayer {
  id: string;
  matchId: string;
  guestId: string;
  characterId: string;
  playerSlot: number;
  result: string | null;
}

interface StoredMatch {
  id: string;
  roomCode: string;
  status: string;
  winnerId: string | null;
  startedAt: Date | null;
  endedAt: Date | null;
}

export class InMemoryPrismaService {
  readonly guests = new Map<string, StoredGuest>();
  readonly matches = new Map<string, StoredMatch>();
  readonly matchPlayers: StoredMatchPlayer[] = [];

  async ping() {
    return { status: 'up' as const, latencyMs: 1 };
  }

  async $transaction<T>(fn: (tx: InMemoryPrismaService) => Promise<T>): Promise<T> {
    return fn(this);
  }

  matchPlayer = {
    update: async ({
      where,
      data,
    }: {
      where: { matchId_guestId: { matchId: string; guestId: string } };
      data: { result?: string; characterId?: string };
    }) => {
      const mp = this.matchPlayers.find(
        (x) =>
          x.matchId === where.matchId_guestId.matchId &&
          x.guestId === where.matchId_guestId.guestId,
      );
      if (!mp) throw new Error('MatchPlayer not found');
      if (data.result !== undefined) mp.result = data.result;
      if (data.characterId !== undefined) mp.characterId = data.characterId;
      return mp;
    },
  };

  guest = {
    create: async ({ data }: { data: { displayName: string; guestTokenHash: string; lastSeenAt?: Date } }) => {
      const row: StoredGuest = {
        id: randomUUID(),
        displayName: data.displayName,
        guestTokenHash: data.guestTokenHash,
        createdAt: new Date(),
        lastSeenAt: data.lastSeenAt ?? null,
      };
      this.guests.set(row.id, row);
      return row;
    },
    findUnique: async ({ where }: { where: { id: string } }) => {
      return this.guests.get(where.id) ?? null;
    },
    update: async ({ where, data }: { where: { id: string }; data: { lastSeenAt?: Date } }) => {
      const existing = this.guests.get(where.id);
      if (!existing) throw new Error('Guest not found');
      if (data.lastSeenAt) existing.lastSeenAt = data.lastSeenAt;
      return existing;
    },
  };

  match = {
    create: async ({
      data,
    }: {
      data: {
        roomCode: string;
        status: string;
        startedAt?: Date;
        players: { create: Array<{ guestId: string; playerSlot: number; characterId: string }> };
      };
    }) => {
      const matchRow: StoredMatch = {
        id: randomUUID(),
        roomCode: data.roomCode,
        status: data.status,
        winnerId: null,
        startedAt: data.startedAt ?? new Date(),
        endedAt: null,
      };
      this.matches.set(matchRow.id, matchRow);
      for (const p of data.players.create) {
        this.matchPlayers.push({
          id: randomUUID(),
          matchId: matchRow.id,
          guestId: p.guestId,
          playerSlot: p.playerSlot,
          characterId: p.characterId,
          result: null,
        });
      }
      return this.hydrateMatch(matchRow);
    },
    findUnique: async ({ where }: { where: { id: string } }) => {
      const row = this.matches.get(where.id);
      return row ? this.hydrateMatch(row) : null;
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: { status?: string; winnerId?: string | null; endedAt?: Date };
    }) => {
      const row = this.matches.get(where.id);
      if (!row) throw new Error('Match not found');
      if (data.status !== undefined) row.status = data.status;
      if (data.winnerId !== undefined) row.winnerId = data.winnerId;
      if (data.endedAt !== undefined) row.endedAt = data.endedAt;
      return this.hydrateMatch(row);
    },
    findMany: async ({
      where,
      take,
      skip,
    }: {
      where: { players: { some: { guestId: string } } };
      take: number;
      skip: number;
    }) => {
      const guestId = where.players.some.guestId;
      const ids = new Set(
        this.matchPlayers
          .filter((mp) => mp.guestId === guestId)
          .map((mp) => mp.matchId),
      );
      const list = Array.from(ids)
        .map((id) => this.matches.get(id)!)
        .sort(
          (a, b) =>
            (b.startedAt?.getTime() ?? 0) - (a.startedAt?.getTime() ?? 0),
        )
        .slice(skip, skip + take);
      return list.map((m) => this.hydrateMatch(m));
    },
  };

  private hydrateMatch(match: StoredMatch) {
    const players = this.matchPlayers
      .filter((mp) => mp.matchId === match.id)
      .sort((a, b) => a.playerSlot - b.playerSlot)
      .map((mp) => {
        const g = this.guests.get(mp.guestId);
        return {
          ...mp,
          guest: {
            id: mp.guestId,
            displayName: g?.displayName ?? 'Unknown',
          },
        };
      });
    return { ...match, players };
  }
}
