import { describe, expect, test } from "vitest";
import { createMemoryStore } from "@/lib/store/memory";
import type { RunRecord } from "@/lib/store/types";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);
const run = (id: string, slug = "gmail"): RunRecord => ({
  id,
  slug,
  input: slug,
  status: "running",
  startedAt: new Date().toISOString(),
  heartbeatAt: new Date().toISOString(),
});
const version = (id: string, createdAt: string): ReportVersion => ({ ...google, id, createdAt });

describe("memory store", () => {
  test("events get increasing seq from 1 and readEvents filters by seq", async () => {
    const s = createMemoryStore();
    await s.createRun(run("r1"));
    const a = await s.appendEvent("r1", { type: "stage", message: "one" });
    const b = await s.appendEvent("r1", { type: "stage", message: "two" });
    await s.appendEvent("r1", { type: "stage", message: "three" });
    expect([a.seq, b.seq]).toEqual([1, 2]);
    expect((await s.readEvents("r1", 1)).map((e) => e.message)).toEqual(["two", "three"]);
  });

  test("activeRunForSlug returns the running run, then null after done", async () => {
    const s = createMemoryStore();
    await s.createRun(run("r1"));
    expect(await s.activeRunForSlug("gmail")).toBe("r1");
    await s.updateRun("r1", { status: "done" });
    expect(await s.activeRunForSlug("gmail")).toBeNull();
  });

  test("latestForSlug returns the newest version", async () => {
    const s = createMemoryStore();
    await s.saveVersion(version("v1", "2026-12-01T00:00:00.000Z"));
    await s.saveVersion(version("v2", "2026-12-05T00:00:00.000Z"));
    expect((await s.latestForSlug("gmail"))?.id).toBe("v2");
  });

  test("falls back to seeded versions", async () => {
    const seeded = { ...version("seed-gmail", "2026-11-01T00:00:00.000Z"), seeded: true };
    const s = createMemoryStore({ seeded: () => [seeded] });
    expect((await s.latestForSlug("gmail"))?.id).toBe("seed-gmail");
    expect((await s.getVersion("seed-gmail"))?.seeded).toBe(true);
    await s.saveVersion(version("v9", "2026-12-05T00:00:00.000Z"));
    expect((await s.latestForSlug("gmail"))?.id).toBe("v9");
    expect(await s.listSlugsWithVersions()).toEqual(["gmail"]);
  });

  test("stage values round-trip", async () => {
    const s = createMemoryStore();
    await s.putStage("r1", "research", { notes: "hi" });
    expect(await s.getStage<{ notes: string }>("r1", "research")).toEqual({ notes: "hi" });
    expect(await s.getStage("r1", "write")).toBeNull();
  });
});
