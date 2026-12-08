export interface AppEnv {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  LOG_LEVEL: string;
  PROTOCOL_VERSION: number;
  DATABASE_URL: string;
  REDIS_URL: string;
}

export function validateEnv(config: Record<string, unknown>): AppEnv {
  const nodeEnv = String(config.NODE_ENV ?? 'development');
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error(`Invalid NODE_ENV: ${nodeEnv}`);
  }

  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid PORT: ${config.PORT}`);
  }

  const protocolVersion = Number(config.PROTOCOL_VERSION ?? 1);
  if (!Number.isInteger(protocolVersion) || protocolVersion < 1) {
    throw new Error(`Invalid PROTOCOL_VERSION: ${config.PROTOCOL_VERSION}`);
  }

  const databaseUrl = String(config.DATABASE_URL ?? '').trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const redisUrl = String(config.REDIS_URL ?? '').trim();
  if (!redisUrl) {
    throw new Error('REDIS_URL is required');
  }

  return {
    NODE_ENV: nodeEnv as AppEnv['NODE_ENV'],
    PORT: port,
    LOG_LEVEL: String(config.LOG_LEVEL ?? (nodeEnv === 'production' ? 'info' : 'debug')),
    PROTOCOL_VERSION: protocolVersion,
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
  };
}
