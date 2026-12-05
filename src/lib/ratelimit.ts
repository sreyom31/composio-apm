import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { hasRedis } from "@/lib/store";

export const RUNS_PER_HOUR = 10;
export const RUNS_PER_DAY_GLOBAL = 200;
export const INTENT_PER_HOUR = 30;

type Limiter = (ip: string) => Promise<boolean>;

export function createMemoryLimiter(opts: { limit: number; windowMs: number; now?: () => number }): Limiter {
  const hits = new Map<string, number[]>();
  const now = opts.now ?? Date.now;
  return async (ip) => {
    const t = now();
    const recent = (hits.get(ip) ?? []).filter((h) => t - h < opts.windowMs);
    if (recent.length >= opts.limit) {
      hits.set(ip, recent);
      return false;
    }
    recent.push(t);
    hits.set(ip, recent);
    return true;
  };
}

const g = globalThis as unknown as { __limiters?: Record<string, Limiter> };

function limiter(name: string, limit: number, windowMs: number, window: `${number} ${"h" | "d"}`): Limiter {
  g.__limiters ??= {};
  if (!g.__limiters[name]) {
    if (hasRedis()) {
      const rl = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(limit, window), prefix: `ratelimit:${name}` });
      g.__limiters[name] = async (key) => (await rl.limit(key)).success;
    } else {
      g.__limiters[name] = createMemoryLimiter({ limit, windowMs });
    }
  }
  return g.__limiters[name];
}

/** A ceiling on new runs across all visitors, so rotating IPs can't run up the bill. */
export async function allowGlobalRun(l: Limiter = limiter("runs-global", RUNS_PER_DAY_GLOBAL, 86_400_000, "1 d")): Promise<boolean> {
  return l("global");
}

/** 10 new runs per hour per IP (sliding window), within the global daily ceiling. */
export async function allowRun(ip: string): Promise<boolean> {
  if (!(await limiter("runs", RUNS_PER_HOUR, 3_600_000, "1 h")(ip))) return false;
  return allowGlobalRun();
}

/** "Change" on Your route calls a model; 30 per hour per IP. */
export async function allowIntent(ip: string): Promise<boolean> {
  return limiter("intent", INTENT_PER_HOUR, 3_600_000, "1 h")(ip);
}
