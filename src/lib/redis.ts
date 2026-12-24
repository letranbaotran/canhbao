import Redis from 'ioredis';

const globalForRedis = globalThis as unknown as {
  easupRedisClient?: Redis;
  easupMemoryRateLimit?: Map<string, { count: number; resetAt: number }>;
};

function getMemoryLimiter() {
  if (!globalForRedis.easupMemoryRateLimit) {
    globalForRedis.easupMemoryRateLimit = new Map();
  }
  return globalForRedis.easupMemoryRateLimit;
}

export function getRedisClient(): Redis {
  if (!globalForRedis.easupRedisClient) {
    const url = process.env.REDIS_URL || 'redis://127.0.0.1:6389';
    const client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      enableOfflineQueue: false,
      retryStrategy: () => null,
    });
    client.on('error', () => {
      // Tránh unhandled error event khi chạy dev/test không bật Redis
    });
    globalForRedis.easupRedisClient = client;
  }
  return globalForRedis.easupRedisClient;
}

async function ensureConnected(client: Redis): Promise<boolean> {
  if (client.status === 'ready') return true;
  try {
    await client.connect();
    return (client.status as string) === 'ready';
  } catch {
    return false;
  }
}

/**
 * Rate Limit qua easup_redis (có fallback in-memory nếu Redis offline)
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; backend: 'redis' | 'memory' }> {
  const client = getRedisClient();
  if (await ensureConnected(client)) {
    try {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSeconds);
      }
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        backend: 'redis',
      };
    } catch {
      // Fallback sang memory
    }
  }

  const mem = getMemoryLimiter();
  const now = Date.now();
  const existing = mem.get(key);
  if (!existing || now > existing.resetAt) {
    mem.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: Math.max(0, limit - 1), backend: 'memory' };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    backend: 'memory',
  };
}

/**
 * Khóa phân tán trên Redis (NX + EX) chống chạy trùng Cron Worker
 */
export async function acquireDistributedLock(
  lockKey: string,
  ttlSeconds: number
): Promise<boolean> {
  const client = getRedisClient();
  if (await ensureConnected(client)) {
    try {
      const result = await client.set(lockKey, new Date().toISOString(), 'EX', ttlSeconds, 'NX');
      return result === 'OK';
    } catch {
      return true;
    }
  }
  return true;
}

export async function releaseDistributedLock(lockKey: string): Promise<void> {
  const client = getRedisClient();
  if (client.status === 'ready') {
    try {
      await client.del(lockKey);
    } catch {
      // Ignored
    }
  }
}

export async function cacheSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number
): Promise<void> {
  const client = getRedisClient();
  if (await ensureConnected(client)) {
    try {
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // Ignored
    }
  }
}

export async function cacheGetJson<T = unknown>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (await ensureConnected(client)) {
    try {
      const raw = await client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  return null;
}
