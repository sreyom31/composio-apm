const jitter = () => new Promise((r) => setTimeout(r, Math.random() * 8));

/** Minimal in-memory stand-in for the @upstash/redis methods the store uses, with network-like jitter. */
export class FakeRedis {
  kv = new Map<string, unknown>();
  lists = new Map<string, unknown[]>();
  zsets = new Map<string, { score: number; member: string }[]>();
  sets = new Map<string, Set<string>>();
  async get<T>(k: string) {
    return (this.kv.has(k) ? structuredClone(this.kv.get(k)) : null) as T | null;
  }
  async set(k: string, v: unknown, opts?: { ex?: number; nx?: boolean }) {
    if (opts?.nx && this.kv.has(k)) return null;
    this.kv.set(k, structuredClone(v));
    return "OK";
  }
  async del(k: string) {
    this.kv.delete(k);
    return 1;
  }
  async incr(k: string) {
    await jitter();
    const n = Number(this.kv.get(k) ?? 0) + 1;
    this.kv.set(k, n);
    return n;
  }
  async rpush(k: string, v: unknown) {
    await jitter();
    const l = this.lists.get(k) ?? [];
    l.push(structuredClone(v));
    this.lists.set(k, l);
    return l.length;
  }
  async lrange<T>(k: string, start: number, end: number) {
    const l = this.lists.get(k) ?? [];
    return structuredClone(l.slice(start, end === -1 ? undefined : end + 1)) as T[];
  }
  async zadd(k: string, e: { score: number; member: string }) {
    const z = (this.zsets.get(k) ?? []).filter((x) => x.member !== e.member);
    z.push(e);
    this.zsets.set(k, z);
    return 1;
  }
  async zrange<T>(k: string, start: number, end: number, opts?: { rev?: boolean }) {
    const z = [...(this.zsets.get(k) ?? [])].sort((a, b) => (opts?.rev ? b.score - a.score : a.score - b.score));
    return z.slice(start, end === -1 ? undefined : end + 1).map((x) => x.member) as T;
  }
  async sadd(k: string, m: string) {
    const s = this.sets.get(k) ?? new Set();
    s.add(m);
    this.sets.set(k, s);
    return 1;
  }
  async smembers(k: string) {
    return [...(this.sets.get(k) ?? [])];
  }
}
