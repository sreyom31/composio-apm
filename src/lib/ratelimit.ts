import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { hasRedis } from "@/lib/store";

export const RUNS_PER_HOUR = 10;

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

const g = globalThis as unknown as { __limiter?: Limiter };

/** 10 new runs per hour per IP (sliding window). */
export async function allowRun(ip: string): Promise<boolean> {
  if (!g.__limiter) {
    if (hasRedis()) {
      const rl = new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(RUNS_PER_HOUR, "1 h"),
        prefix: "ratelimit:runs",
      });
      g.__limiter = async (key) => (await rl.limit(key)).success;
    } else {
      g.__limiter = createMemoryLimiter({ limit: RUNS_PER_HOUR, windowMs: 3_600_000 });
    }
  }
  return g.__limiter(ip);
}
