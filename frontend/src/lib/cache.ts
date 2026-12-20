// Server-only module (imported from Route Handlers only).
import type Redis from 'ioredis';

/**
 * Cache layer (target architecture: Redis).
 * - REDIS_URL set  -> ioredis client (lazy singleton, failure-tolerant).
 * - REDIS_URL unset -> in-process memory cache with the same semantics,
 *   so the app runs everywhere today and upgrades to Redis by config only.
 * All operations fail open: a cache outage never breaks a request.
 */

type Entry = { value: string; expires: number };
const memory = new Map<string, Entry>();
let redis: Redis | null = null;
let redisInitTried = false;

async function getRedis(): Promise<Redis | null> {
  const url = process.env.REDIS_URL || '';
  if (!url) return null;
  if (redis) return redis;
  if (redisInitTried) return null;
  redisInitTried = true;
  try {
    const RedisCtor = (await import('ioredis')).default;
    redis = new RedisCtor(url, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
    redis.on('error', () => { /* fail open to memory */ });
    await redis.connect();
    return redis;
  } catch { redis = null; return null; }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const r = await getRedis();
    if (r) { const v = await r.get(key); return v ? (JSON.parse(v) as T) : null; }
  } catch { /* fall through */ }
  const hit = memory.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) { memory.delete(key); return null; }
  return JSON.parse(hit.value) as T;
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
  try {
    const r = await getRedis();
    if (r) { await r.set(key, JSON.stringify(value), 'EX', ttlSeconds); return; }
  } catch { /* fall through */ }
  memory.set(key, { value: JSON.stringify(value), expires: Date.now() + ttlSeconds * 1000 });
}

export async function cacheDel(key: string): Promise<void> {
  try { const r = await getRedis(); if (r) await r.del(key); } catch { /* ignore */ }
  memory.delete(key);
}

/** Read-through helper: cached value or compute-and-store. */
export async function cacheWrap<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<{ value: T; cached: boolean }> {
  const hit = await cacheGet<T>(key);
  if (hit !== null) return { value: hit, cached: true };
  const value = await fn();
  await cacheSet(key, value, ttlSeconds);
  return { value, cached: false };
}

export function cacheBackend(): string { return process.env.REDIS_URL ? 'redis' : 'memory (set REDIS_URL for Redis)'; }
