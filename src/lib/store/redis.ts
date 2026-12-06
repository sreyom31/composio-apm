import { Redis } from "@upstash/redis";
import type { ReportVersion } from "@/lib/report/schema";
import { canonical, type RunEvent, type RunRecord, type Store, type StoreOptions } from "./types";

const ACTIVE_TTL_S = 600;

/** Upstash-backed store; mirrors the memory store's behaviour. */
export function createRedisStore(redis: Redis, opts: StoreOptions = {}): Store {
  const seeded = () => opts.seeded?.() ?? [];
  // The newest 20 stored versions plus any hand-checked ones, newest first.
  const versionsForSlug = async (slug: string): Promise<ReportVersion[]> => {
    const ids = await redis.zrange<string[]>(`slug:${slug}:versions`, 0, 19, { rev: true });
    const stored = (await Promise.all(ids.map((id) => redis.get<ReportVersion>(`version:${id}`)))).filter((x): x is ReportVersion => Boolean(x));
    return [...stored, ...seeded().filter((v) => v.app.slug === slug)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  };
  return {
    async createRun(r) {
      await redis.set(`run:${r.id}`, r);
    },
    async getRun(id) {
      const r = await redis.get<RunRecord>(`run:${id}`);
      if (!r) return null;
      const hb = await redis.get<string>(`run:${id}:hb`);
      return hb && hb > r.heartbeatAt ? { ...r, heartbeatAt: hb } : r;
    },
    async claimSlug(slug, runId) {
      const key = `slug:${slug}:active`;
      if (await redis.set(key, runId, { nx: true, ex: ACTIVE_TTL_S })) return null;
      const owner = await redis.get<string>(key);
      const ownerRun = owner ? await redis.get<RunRecord>(`run:${owner}`) : null;
      if (owner && owner !== runId && (!ownerRun || ownerRun.status === "running")) return owner;
      await redis.set(key, runId, { ex: ACTIVE_TTL_S });
      return null;
    },
    async heartbeat(runId) {
      await redis.set(`run:${runId}:hb`, new Date().toISOString(), { ex: 86_400 });
    },
    async updateRun(id, patch) {
      const r = await redis.get<RunRecord>(`run:${id}`);
      if (!r) return;
      const next = { ...r, ...patch };
      await redis.set(`run:${id}`, next);
      if (next.status !== "running") await redis.del(`slug:${r.slug}:active`);
    },
    async activeRunForSlug(slug) {
      const id = await redis.get<string>(`slug:${slug}:active`);
      if (!id) return null;
      const r = await redis.get<RunRecord>(`run:${id}`);
      return r?.status === "running" ? id : null;
    },
    // One atomic RPUSH per event; the sequence number is the event's position in the list,
    // so readers resuming from any offset never skip or repeat an event.
    async appendEvent(runId, e) {
      const body = { ...e, at: new Date().toISOString() };
      const length = await redis.rpush(`run:${runId}:events`, body);
      return { ...body, seq: length };
    },
    async readEvents(runId, fromSeq) {
      const list = await redis.lrange<Omit<RunEvent, "seq">>(`run:${runId}:events`, fromSeq, -1);
      return list.map((e, i) => ({ ...e, seq: fromSeq + i + 1 }));
    },
    async saveVersion(v) {
      await redis.set(`version:${v.id}`, v);
      await redis.zadd(`slug:${v.app.slug}:versions`, { score: Date.parse(v.createdAt), member: v.id });
      await redis.sadd("slugs", v.app.slug);
    },
    async getVersion(id) {
      return (await redis.get<ReportVersion>(`version:${id}`)) ?? seeded().find((v) => v.id === id) ?? null;
    },
    async latestForSlug(slug) {
      return canonical(await versionsForSlug(slug));
    },
    versionsForSlug,
    async listSlugsWithVersions() {
      const stored = await redis.smembers("slugs");
      return [...new Set([...stored, ...seeded().map((v) => v.app.slug)])].sort();
    },
    async putStage(runId, stage, value) {
      await redis.set(`run:${runId}:stage:${stage}`, value, { ex: 86_400 });
    },
    async getStage<T>(runId: string, stage: string) {
      return (await redis.get<T>(`run:${runId}:stage:${stage}`)) ?? null;
    },
  };
}
