import { Redis } from "@upstash/redis";
import { createMemoryStore } from "./memory";
import { createRedisStore } from "./redis";
import { loadSeeded } from "./seeded";
import type { Store } from "./types";

const g = globalThis as unknown as { __store?: Store };

export function hasRedis(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

/** Redis when Upstash credentials are set, otherwise one in-memory store per process. */
export function getStore(): Store {
  if (!g.__store) {
    g.__store = hasRedis()
      ? createRedisStore(Redis.fromEnv(), { seeded: () => loadSeeded() })
      : createMemoryStore({ seeded: () => loadSeeded() });
  }
  return g.__store;
}

export type { Store, RunRecord, RunEvent, RunStatus } from "./types";
