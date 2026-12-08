import { randomUUID } from 'crypto';

export const CURRENT_PROTOCOL_VERSION = 1;

export type ClientEventType =
  | 'room:subscribe'
  | 'player:ready'
  | 'player:leave'
  | 'network:heartbeat'
  | 'session:resume'
  | 'battle:select'
  | 'battle:loaded'
  | 'battle:input'
  | 'battle:checkpoint'
  | 'battle:round_claim';

export type ServerEventType =
  | 'session:connected'
  | 'session:restored'
  | 'room:updated'
  | 'player:joined'
  | 'player:left'
  | 'battle:starting'
  | 'battle:select_update'
  | 'battle:state'
  | 'battle:tick'
  | 'battle:round_result'
  | 'battle:result'
  | 'network:pong'
  | 'connection:warning'
  | 'connection:restored'
  | 'error';

export interface WsEnvelope<T = Record<string, unknown>> {
  protocolVersion: number;
  eventId: string;
  type: string;
  sequence: number;
  timestamp: number;
  roomId?: string;
  matchId?: string;
  payload?: T;
}

export interface ParsedWsResult {
  ok: true;
  envelope: WsEnvelope;
}

export interface ParsedWsError {
  ok: false;
  code: string;
  message: string;
}

export function parseClientEnvelope(
  raw: string,
  expectedVersion = CURRENT_PROTOCOL_VERSION,
): ParsedWsResult | ParsedWsError {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'Message must be valid JSON',
    };
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'Envelope must be a JSON object',
    };
  }

  const rec = obj as Record<string, unknown>;
  if (rec.protocolVersion !== expectedVersion) {
    return {
      ok: false,
      code: 'PROTOCOL_VERSION_MISMATCH',
      message: `Unsupported protocolVersion. Expected ${expectedVersion}`,
    };
  }

  if (typeof rec.eventId !== 'string' || rec.eventId.trim().length === 0 || rec.eventId.length > 64) {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'eventId must be a non-empty string (max 64 chars)',
    };
  }

  if (typeof rec.type !== 'string' || rec.type.trim().length === 0) {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'type must be a non-empty string',
    };
  }

  if (
    typeof rec.sequence !== 'number' ||
    !Number.isInteger(rec.sequence) ||
    rec.sequence < 0
  ) {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'sequence must be a non-negative integer',
    };
  }

  if (typeof rec.timestamp !== 'number' || !Number.isFinite(rec.timestamp)) {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'timestamp must be a finite number',
    };
  }

  if (
    rec.payload !== undefined &&
    (typeof rec.payload !== 'object' || rec.payload === null || Array.isArray(rec.payload))
  ) {
    return {
      ok: false,
      code: 'PROTOCOL_ERROR',
      message: 'payload must be a JSON object when provided',
    };
  }

  return {
    ok: true,
    envelope: {
      protocolVersion: rec.protocolVersion,
      eventId: rec.eventId,
      type: rec.type,
      sequence: rec.sequence,
      timestamp: rec.timestamp,
      roomId: typeof rec.roomId === 'string' ? rec.roomId : undefined,
      matchId: typeof rec.matchId === 'string' ? rec.matchId : undefined,
      payload: (rec.payload as Record<string, unknown> | undefined) ?? {},
    },
  };
}

export function buildServerEnvelope<T = Record<string, unknown>>(
  type: ServerEventType,
  sequence: number,
  payload: T,
  meta?: { roomId?: string; matchId?: string },
): WsEnvelope<T> {
  return {
    protocolVersion: CURRENT_PROTOCOL_VERSION,
    eventId: randomUUID(),
    type,
    sequence,
    timestamp: Date.now(),
    ...(meta?.roomId ? { roomId: meta.roomId } : {}),
    ...(meta?.matchId ? { matchId: meta.matchId } : {}),
    payload,
  };
}

/**
 * Bounded FIFO set for O(1) duplicate eventId rejection per connection.
 */
export class EventDeduplicator {
  private readonly seen = new Set<string>();
  private readonly queue: string[] = [];

  constructor(private readonly maxEntries = 256) {}

  isDuplicate(eventId: string): boolean {
    if (this.seen.has(eventId)) {
      return true;
    }
    this.seen.add(eventId);
    this.queue.push(eventId);
    if (this.queue.length > this.maxEntries) {
      const oldest = this.queue.shift();
      if (oldest) {
        this.seen.delete(oldest);
      }
    }
    return false;
  }
}
