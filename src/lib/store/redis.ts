import { Redis } from "@upstash/redis";
import type { ReportVersion } from "@/lib/report/schema";
import { newest, type RunEvent, type RunRecord, type Store, type StoreOptions } from "./types";

const ACTIVE_TTL_S = 600;

/** Upstash-backed store; mirrors the memory store's behaviour. */
export function createRedisStore(redis: Redis, opts: StoreOptions = {}): Store {
  const seeded = () => opts.seeded?.() ?? [];
  return {
    async createRun(r) {
      await redis.set(`run:${r.id}`, r);
      await redis.set(`slug:${r.slug}:active`, r.id, { ex: ACTIVE_TTL_S });
    },
    async getRun(id) {
      return (await redis.get<RunRecord>(`run:${id}`)) ?? null;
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
    async appendEvent(runId, e) {
      const seq = await redis.incr(`run:${runId}:seq`);
      const ev: RunEvent = { ...e, seq, at: new Date().toISOString() };
      await redis.rpush(`run:${runId}:events`, ev);
      return ev;
    },
    async readEvents(runId, fromSeq) {
      const list = await redis.lrange<RunEvent>(`run:${runId}:events`, fromSeq, -1);
      return list.filter((e) => e.seq > fromSeq).sort((a, b) => a.seq - b.seq);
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
      const ids = await redis.zrange<string[]>(`slug:${slug}:versions`, 0, 0, { rev: true });
      const stored = ids[0] ? await redis.get<ReportVersion>(`version:${ids[0]}`) : null;
      return newest([...(stored ? [stored] : []), ...seeded().filter((v) => v.app.slug === slug)]);
    },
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
