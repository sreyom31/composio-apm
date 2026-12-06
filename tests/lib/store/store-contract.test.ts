import { describe, expect, test } from "vitest";
import type { Redis } from "@upstash/redis";
import { createMemoryStore } from "@/lib/store/memory";
import { createRedisStore } from "@/lib/store/redis";
import type { RunRecord, Store } from "@/lib/store/types";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import { FakeRedis } from "../../helpers/fake-redis";

const google = ReportVersionSchema.parse(googleJson);
const v = (id: string, createdAt: string, extra: Partial<ReportVersion> = {}): ReportVersion => ({ ...google, id, createdAt, ...extra });
const run = (id: string): RunRecord => ({ id, slug: "gmail", input: "gmail", status: "running", startedAt: "2020-01-01T00:00:00Z", heartbeatAt: "2020-01-01T00:00:00Z" });

const stores: [string, () => Store][] = [
  ["memory", () => createMemoryStore()],
  ["redis", () => createRedisStore(new FakeRedis() as unknown as Redis)],
];

describe.each(stores)("%s store contract", (_name, make) => {
  test("concurrent appends get sequence numbers that match read order", async () => {
    const s = make();
    await s.createRun(run("r1"));
    await Promise.all([s.appendEvent("r1", { type: "source", message: "a" }), s.appendEvent("r1", { type: "source", message: "b" }), s.appendEvent("r1", { type: "source", message: "c" })]);
    const all = await s.readEvents("r1", 0);
    expect(all.map((e) => e.seq)).toEqual([1, 2, 3]);
    const after1 = await s.readEvents("r1", 1);
    expect(after1.map((e) => e.seq)).toEqual([2, 3]);
    expect(after1[0].message).toBe(all[1].message);
  });

  test("claimSlug lets exactly one run own an app", async () => {
    const s = make();
    expect(await s.claimSlug("gmail", "r1")).toBeNull();
    expect(await s.claimSlug("gmail", "r2")).toBe("r1");
  });

  test("a heartbeat never overwrites a finished run", async () => {
    const s = make();
    await s.createRun(run("r1"));
    await s.updateRun("r1", { status: "done", reportId: "r_x" });
    await s.heartbeat("r1");
    const r = await s.getRun("r1");
    expect(r?.status).toBe("done");
    expect(r?.reportId).toBe("r_x");
    expect(r!.heartbeatAt > "2020-01-01T00:00:00Z").toBe(true);
  });

  test("latest prefers a complete version without a custom goal", async () => {
    const s = make();
    await s.saveVersion(v("plain", "2026-12-01T00:00:00Z"));
    await s.saveVersion(v("goal", "2026-12-02T00:00:00Z", { intent: "steer the guide" }));
    await s.saveVersion(v("partial", "2026-12-03T00:00:00Z", { complete: false }));
    expect((await s.latestForSlug("gmail"))?.id).toBe("plain");
  });

  test("versionsForSlug lists an app's saved versions, newest first", async () => {
    const s = make();
    await s.saveVersion(v("a", "2026-12-01T00:00:00Z"));
    await s.saveVersion(v("c", "2026-12-03T00:00:00Z"));
    await s.saveVersion(v("b", "2026-12-02T00:00:00Z"));
    expect((await s.versionsForSlug("gmail")).map((x) => x.id)).toEqual(["c", "b", "a"]);
    expect(await s.versionsForSlug("nothing")).toEqual([]);
  });

  test("latest falls back to whatever exists", async () => {
    const s = make();
    await s.saveVersion(v("partial", "2026-12-03T00:00:00Z", { complete: false }));
    expect((await s.latestForSlug("gmail"))?.id).toBe("partial");
  });
});
