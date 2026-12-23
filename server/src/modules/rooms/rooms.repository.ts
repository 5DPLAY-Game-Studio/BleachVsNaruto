import { Injectable } from '@nestjs/common';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { RoomDomainModel } from './room.types';

const ROOM_TTL_SEC = 60 * 30; // 30 minutes
const ROOMS_INDEX_KEY = 'rooms:index';

// Atomic join script: guarantees only one concurrent request claims an empty slot.
const ATOMIC_JOIN_LUA = `
local roomKey = KEYS[1]
local guestRoomKey = KEYS[2]
local guestId = ARGV[1]
local displayName = ARGV[2]
local nowIso = ARGV[3]
local ttl = tonumber(ARGV[4])

local raw = redis.call('GET', roomKey)
if not raw then
  return 'ERR:ROOM_NOT_FOUND'
end

local room = cjson.decode(raw)
if room.status ~= 'WAITING' then
  return 'ERR:ROOM_ALREADY_STARTED'
end

-- Idempotent rejoin if guest already occupies a slot in this room
for i = 1, #room.players do
  if room.players[i].guestId == guestId then
    room.players[i].displayName = displayName
    room.updatedAt = nowIso
    local encoded = cjson.encode(room)
    redis.call('SET', roomKey, encoded, 'EX', ttl)
    redis.call('SET', guestRoomKey, room.id, 'EX', ttl)
    return 'OK:' .. encoded
  end
end

-- Claim first empty slot (1 or 2)
local claimed = false
for i = 1, #room.players do
  if room.players[i].guestId == cjson.null or room.players[i].guestId == nil then
    room.players[i].guestId = guestId
    room.players[i].displayName = displayName
    room.players[i].ready = false
    claimed = true
    break
  end
end

if not claimed then
  return 'ERR:ROOM_FULL'
end

room.updatedAt = nowIso
local encoded = cjson.encode(room)
redis.call('SET', roomKey, encoded, 'EX', ttl)
redis.call('SET', guestRoomKey, room.id, 'EX', ttl)
return 'OK:' .. encoded
`;

// Atomic ready toggle script
const ATOMIC_READY_LUA = `
local roomKey = KEYS[1]
local guestId = ARGV[1]
local readyBool = (ARGV[2] == 'true')
local nowIso = ARGV[3]
local ttl = tonumber(ARGV[4])

local raw = redis.call('GET', roomKey)
if not raw then
  return 'ERR:ROOM_NOT_FOUND'
end

local room = cjson.decode(raw)
if room.status ~= 'WAITING' then
  return 'ERR:ROOM_ALREADY_STARTED'
end

local found = false
for i = 1, #room.players do
  if room.players[i].guestId == guestId then
    room.players[i].ready = readyBool
    found = true
    break
  end
end

if not found then
  return 'ERR:NOT_IN_ROOM'
end

room.updatedAt = nowIso
local encoded = cjson.encode(room)
redis.call('SET', roomKey, encoded, 'EX', ttl)
return 'OK:' .. encoded
`;

// Atomic leave script: removes player, migrates host if needed, or deletes empty room.
const ATOMIC_LEAVE_LUA = `
local roomKey = KEYS[1]
local codeKey = KEYS[2]
local indexKey = KEYS[3]
local guestRoomKey = KEYS[4]
local guestId = ARGV[1]
local nowIso = ARGV[2]
local ttl = tonumber(ARGV[3])

local raw = redis.call('GET', roomKey)
if not raw then
  redis.call('DEL', guestRoomKey)
  return 'ERR:ROOM_NOT_FOUND'
end

local room = cjson.decode(raw)
local found = false
local remainingHost = nil
local remainingCount = 0

for i = 1, #room.players do
  if room.players[i].guestId == guestId then
    room.players[i].guestId = cjson.null
    room.players[i].displayName = cjson.null
    room.players[i].ready = false
    found = true
  elseif room.players[i].guestId ~= cjson.null and room.players[i].guestId ~= nil then
    remainingCount = remainingCount + 1
    if not remainingHost then
      remainingHost = room.players[i].guestId
    end
  end
end

if not found then
  return 'ERR:NOT_IN_ROOM'
end

redis.call('DEL', guestRoomKey)

if remainingCount == 0 then
  redis.call('DEL', roomKey)
  redis.call('DEL', codeKey)
  redis.call('SREM', indexKey, room.id)
  return 'DELETED'
end

if room.hostId == guestId and remainingHost then
  room.hostId = remainingHost
end

room.updatedAt = nowIso
local encoded = cjson.encode(room)
redis.call('SET', roomKey, encoded, 'EX', ttl)
return 'OK:' .. encoded
`;

// Atomic start transition: host-only, 2 players present, both ready, WAITING -> STARTING
const ATOMIC_START_LUA = `
local roomKey = KEYS[1]
local guestId = ARGV[1]
local matchId = ARGV[2]
local nowIso = ARGV[3]
local ttl = tonumber(ARGV[4])

local raw = redis.call('GET', roomKey)
if not raw then
  return 'ERR:ROOM_NOT_FOUND'
end

local room = cjson.decode(raw)
if room.status ~= 'WAITING' then
  return 'ERR:ROOM_ALREADY_STARTED'
end
if room.hostId ~= guestId then
  return 'ERR:NOT_ROOM_HOST'
end

local count = 0
for i = 1, #room.players do
  if room.players[i].guestId ~= cjson.null and room.players[i].guestId ~= nil then
    count = count + 1
    if not room.players[i].ready then
      return 'ERR:PLAYER_NOT_READY'
    end
  end
end

if count < 2 then
  return 'ERR:PLAYER_NOT_READY'
end

room.status = 'STARTING'
room.matchId = matchId
room.updatedAt = nowIso
local encoded = cjson.encode(room)
redis.call('SET', roomKey, encoded, 'EX', ttl)
return 'OK:' .. encoded
`;

export type AtomicOpResult =
  | { ok: true; room: RoomDomainModel }
  | { ok: true; deleted: true }
  | { ok: false; reason: string };

@Injectable()
export class RoomsRepository {
  constructor(private readonly redis: RedisService) {}

  async create(room: RoomDomainModel): Promise<boolean> {
    const codeKey = this.codeKey(room.code);
    const claimedCode = await this.redis.raw.set(
      codeKey,
      room.id,
      'EX',
      ROOM_TTL_SEC,
      'NX',
    );
    if (claimedCode !== 'OK') {
      return false;
    }

    const pipeline = this.redis.raw.pipeline();
    pipeline.set(this.roomKey(room.id), JSON.stringify(room), 'EX', ROOM_TTL_SEC);
    pipeline.sadd(ROOMS_INDEX_KEY, room.id);
    pipeline.set(this.guestRoomKey(room.hostId), room.id, 'EX', ROOM_TTL_SEC);
    await pipeline.exec();
    return true;
  }

  async findById(roomId: string): Promise<RoomDomainModel | null> {
    const raw = await this.redis.raw.get(this.roomKey(roomId));
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as RoomDomainModel;
  }

  async findIdByCode(code: string): Promise<string | null> {
    return this.redis.raw.get(this.codeKey(code.toUpperCase()));
  }

  async findByCode(code: string): Promise<RoomDomainModel | null> {
    const roomId = await this.findIdByCode(code);
    if (!roomId) {
      return null;
    }
    return this.findById(roomId);
  }

  async findRoomIdForGuest(guestId: string): Promise<string | null> {
    return this.redis.raw.get(this.guestRoomKey(guestId));
  }

  async listActive(): Promise<RoomDomainModel[]> {
    const ids = await this.redis.raw.smembers(ROOMS_INDEX_KEY);
    if (ids.length === 0) {
      return [];
    }

    const keys = ids.map((id) => this.roomKey(id));
    const values = await this.redis.raw.mget(...keys);
    const rooms: RoomDomainModel[] = [];
    const staleIds: string[] = [];

    values.forEach((raw, idx) => {
      if (!raw) {
        staleIds.push(ids[idx]);
      } else {
        rooms.push(JSON.parse(raw) as RoomDomainModel);
      }
    });

    if (staleIds.length > 0) {
      await this.redis.raw.srem(ROOMS_INDEX_KEY, ...staleIds);
    }

    return rooms.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async atomicJoin(
    roomId: string,
    guestId: string,
    displayName: string,
  ): Promise<AtomicOpResult> {
    const res = (await this.redis.raw.eval(
      ATOMIC_JOIN_LUA,
      2,
      this.roomKey(roomId),
      this.guestRoomKey(guestId),
      guestId,
      displayName,
      new Date().toISOString(),
      String(ROOM_TTL_SEC),
    )) as string;

    return this.parseLuaResult(res);
  }

  async atomicSetReady(
    roomId: string,
    guestId: string,
    ready: boolean,
  ): Promise<AtomicOpResult> {
    const res = (await this.redis.raw.eval(
      ATOMIC_READY_LUA,
      1,
      this.roomKey(roomId),
      guestId,
      ready ? 'true' : 'false',
      new Date().toISOString(),
      String(ROOM_TTL_SEC),
    )) as string;

    return this.parseLuaResult(res);
  }

  async atomicLeave(
    roomId: string,
    roomCode: string,
    guestId: string,
  ): Promise<AtomicOpResult> {
    const res = (await this.redis.raw.eval(
      ATOMIC_LEAVE_LUA,
      4,
      this.roomKey(roomId),
      this.codeKey(roomCode),
      ROOMS_INDEX_KEY,
      this.guestRoomKey(guestId),
      guestId,
      new Date().toISOString(),
      String(ROOM_TTL_SEC),
    )) as string;

    return this.parseLuaResult(res);
  }

  async atomicStart(
    roomId: string,
    guestId: string,
    matchId: string,
  ): Promise<AtomicOpResult> {
    const res = (await this.redis.raw.eval(
      ATOMIC_START_LUA,
      1,
      this.roomKey(roomId),
      guestId,
      matchId,
      new Date().toISOString(),
      String(ROOM_TTL_SEC),
    )) as string;

    return this.parseLuaResult(res);
  }

  async deleteRoom(room: RoomDomainModel): Promise<void> {
    const pipeline = this.redis.raw.pipeline();
    pipeline.del(this.roomKey(room.id));
    pipeline.del(this.codeKey(room.code));
    pipeline.srem(ROOMS_INDEX_KEY, room.id);
    for (const p of room.players) {
      if (p.guestId) {
        pipeline.del(this.guestRoomKey(p.guestId));
      }
    }
    await pipeline.exec();
  }

  async save(room: RoomDomainModel): Promise<void> {
    await this.redis.raw.set(
      this.roomKey(room.id),
      JSON.stringify(room),
      'EX',
      ROOM_TTL_SEC,
    );
  }

  private parseLuaResult(res: string): AtomicOpResult {
    if (res === 'DELETED') {
      return { ok: true, deleted: true };
    }
    if (res.startsWith('OK:')) {
      return { ok: true, room: JSON.parse(res.slice(3)) as RoomDomainModel };
    }
    if (res.startsWith('ERR:')) {
      return { ok: false, reason: res.slice(4) };
    }
    return { ok: false, reason: 'INTERNAL_ERROR' };
  }

  private roomKey(roomId: string): string {
    return `room:${roomId}`;
  }

  private codeKey(code: string): string {
    return `room:code:${code.toUpperCase()}`;
  }

  private guestRoomKey(guestId: string): string {
    return `guest:${guestId}:room`;
  }
}
