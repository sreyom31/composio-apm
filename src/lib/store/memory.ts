import type { ReportVersion } from "@/lib/report/schema";
import { canonical, type RunEvent, type RunRecord, type Store, type StoreOptions } from "./types";

export function createMemoryStore(opts: StoreOptions = {}): Store {
  const runs = new Map<string, RunRecord>();
  const events = new Map<string, RunEvent[]>();
  const versions = new Map<string, ReportVersion>();
  const stages = new Map<string, unknown>();
  const claims = new Map<string, string>();
  const seeded = () => opts.seeded?.() ?? [];

  return {
    async createRun(r) {
      runs.set(r.id, { ...r });
    },
    async getRun(id) {
      return runs.get(id) ?? null;
    },
    async updateRun(id, patch) {
      const r = runs.get(id);
      if (r) runs.set(id, { ...r, ...patch });
    },
    async activeRunForSlug(slug) {
      for (const r of runs.values()) if (r.slug === slug && r.status === "running") return r.id;
      return null;
    },
    async claimSlug(slug, runId) {
      const owner = claims.get(slug);
      if (owner && owner !== runId && (runs.get(owner)?.status ?? "running") === "running") return owner;
      claims.set(slug, runId);
      return null;
    },
    async heartbeat(runId) {
      const r = runs.get(runId);
      if (r) runs.set(runId, { ...r, heartbeatAt: new Date().toISOString() });
    },
    async appendEvent(runId, e) {
      const list = events.get(runId) ?? [];
      const ev: RunEvent = { ...e, seq: list.length + 1, at: new Date().toISOString() };
      list.push(ev);
      events.set(runId, list);
      return ev;
    },
    async readEvents(runId, fromSeq) {
      return (events.get(runId) ?? []).filter((e) => e.seq > fromSeq);
    },
    async saveVersion(v) {
      versions.set(v.id, v);
    },
    async getVersion(id) {
      return versions.get(id) ?? seeded().find((v) => v.id === id) ?? null;
    },
    async latestForSlug(slug) {
      return canonical([...versions.values(), ...seeded()].filter((v) => v.app.slug === slug));
    },
    async versionsForSlug(slug) {
      return [...versions.values(), ...seeded()].filter((v) => v.app.slug === slug).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async listSlugsWithVersions() {
      return [...new Set([...versions.values(), ...seeded()].map((v) => v.app.slug))].sort();
    },
    async putStage(runId, stage, value) {
      stages.set(`${runId}:${stage}`, value);
    },
    async getStage<T>(runId: string, stage: string) {
      return (stages.get(`${runId}:${stage}`) as T | undefined) ?? null;
    },
  };
}
