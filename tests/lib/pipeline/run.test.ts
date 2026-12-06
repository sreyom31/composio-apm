import { describe, expect, test } from "vitest";
import { composeVersion } from "@/lib/pipeline/compose";
import { runPipeline, startRun, type Stages } from "@/lib/pipeline/run";
import { SourceRegistry } from "@/lib/pipeline/registry";
import { createMemoryStore } from "@/lib/store/memory";
import type { Store } from "@/lib/store/types";
import { ReportVersionSchema, type ReportDraft } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);
const { id: _i, createdAt: _c, complete: _p, seeded: _s, sources, corrections: _x, ...rest } = google;
const draft: ReportDraft = rest;
const app = { name: "Gmail", slug: "gmail", domain: "google.com", confidence: "high" as const };

function stubStages(over: Partial<Stages> = {}): Stages {
  return {
    resolve: async () => app,
    composio: async () => ({ managed: "yes", toolkitSlug: "gmail" }),
    research: async (_input, onEvent) => {
      onEvent({ type: "source", message: "Read a page" });
      return { notes: "n", findings: [], registry: new SourceRegistry(sources), searches: 1, fetches: 3, timedOut: false };
    },
    write: async () => structuredClone(draft),
    conditions: async (d) => ({ draft: d, verdicts: [] }),
    links: async (urls) => Object.fromEntries(urls.map((u) => [u, { ok: true, status: 200, checkedAt: "2026-12-06" }])),
    ...over,
  };
}

async function waitForRun(store: Store, runId: string) {
  for (let i = 0; i < 200; i++) {
    const r = await store.getRun(runId);
    if (r && r.status !== "running") return r;
    await new Promise((res) => setTimeout(res, 5));
  }
  throw new Error("run did not finish");
}

const newRun = async (store: Store, id = "run1") => {
  const now = new Date().toISOString();
  await store.createRun({ id, slug: "gmail", input: "gmail", status: "running", startedAt: now, heartbeatAt: now });
};

describe("runPipeline", () => {
  test("emits stage events in order and saves a version", async () => {
    const store = createMemoryStore();
    await newRun(store);
    await runPipeline("run1", { input: "gmail" }, { store, stages: stubStages() });
    const events = await store.readEvents("run1", 0);
    const stages = events.filter((e) => e.type === "stage" && (e.data as { status: string }).status === "start").map((e) => (e.data as { stage: string }).stage);
    expect(stages).toEqual(["resolve", "composio", "research", "write", "check", "save"]);
    const done = events[events.length - 1];
    expect(done.type).toBe("done");
    const v = await store.getVersion((done.data as { reportId: string }).reportId);
    expect(v?.complete).toBe(true);
    expect((await store.getRun("run1"))?.status).toBe("done");
    expect(events.some((e) => e.type === "draft")).toBe(true);
  });

  test("saves a partial version when a stage fails", async () => {
    const store = createMemoryStore();
    await newRun(store);
    await runPipeline("run1", { input: "gmail" }, {
      store,
      stages: stubStages({
        write: async () => {
          throw new Error("model down");
        },
      }),
    });
    const events = await store.readEvents("run1", 0);
    const last = events[events.length - 1];
    expect(last.type).toBe("incomplete");
    expect((await store.getRun("run1"))?.status).toBe("incomplete");
    const v = await store.getVersion((last.data as { reportId: string }).reportId);
    expect(v?.complete).toBe(false);
    expect(v?.confidence).toBe("low");
  });
});

describe("review fixes: run robustness", () => {
  test("a run cut off after writing saves a quote-checked partial", async () => {
    const store = createMemoryStore();
    await newRun(store);
    const bad = structuredClone(draft);
    bad.requirements.find((r) => r.id === "restricted-assessment")!.condition!.evidence = [
      { kind: "source", sourceId: "S2", quote: "assessments are optional for every app we know of" },
    ];
    await runPipeline("run1", { input: "gmail" }, {
      store,
      stages: stubStages({ write: async () => bad, conditions: () => new Promise(() => {}) }),
      stageTimeoutsMs: { check: 20 },
    });
    const events = await store.readEvents("run1", 0);
    const last = events[events.length - 1];
    expect(last.type).toBe("incomplete");
    const v = await store.getVersion((last.data as { reportId: string }).reportId);
    expect(v?.requirements.find((r) => r.id === "restricted-assessment")?.condition).toBeUndefined();
  });

  test("a hung stage times out instead of hanging the run", async () => {
    const store = createMemoryStore();
    await newRun(store);
    await runPipeline("run1", { input: "gmail" }, { store, stages: stubStages({ write: () => new Promise(() => {}) }), stageTimeoutsMs: { write: 20 } });
    expect((await store.getRun("run1"))?.status).toBe("incomplete");
  });

  test("raw errors don't reach the saved report", async () => {
    const store = createMemoryStore();
    await newRun(store);
    await runPipeline("run1", { input: "gmail" }, { store, stages: stubStages({ write: async () => { throw new Error("ZodError: secret internal detail at path x"); } }) });
    const events = await store.readEvents("run1", 0);
    const v = await store.getVersion((events[events.length - 1].data as { reportId: string }).reportId);
    expect(JSON.stringify(v)).not.toContain("ZodError");
    expect(JSON.stringify(events)).not.toContain("secret internal detail");
  });

  test("an app that can't be found ends without a fake report", async () => {
    const store = createMemoryStore();
    await newRun(store);
    const { AppNotFoundError } = await import("@/lib/pipeline/resolve");
    await runPipeline("run1", { input: "zzqx" }, { store, stages: stubStages({ resolve: async () => { throw new AppNotFoundError(); } }) });
    const events = await store.readEvents("run1", 0);
    const last = events[events.length - 1];
    expect(last.type).toBe("incomplete");
    expect(last.message).toContain("Couldn't find a product called that");
    expect((last.data as { reportId?: string } | undefined)?.reportId).toBeUndefined();
  });

  test("a slug override keeps the library slug", async () => {
    const store = createMemoryStore();
    await newRun(store);
    await runPipeline("run1", { input: "Google Calendar", slug: "googlecalendar" }, { store, stages: stubStages() });
    const events = await store.readEvents("run1", 0);
    const v = await store.getVersion((events[events.length - 1].data as { reportId: string }).reportId);
    expect(v?.app.slug).toBe("googlecalendar");
  });
});

describe("startRun", () => {
  test("dedupes in-flight runs for the same app", async () => {
    const store = createMemoryStore();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const stages = stubStages({
      research: async () => {
        await gate;
        return { notes: "", findings: [], registry: new SourceRegistry(sources), searches: 0, fetches: 0, timedOut: false };
      },
    });
    const a = await startRun({ raw: "gmail", ip: "1" }, { store, stages, allow: async () => true });
    const b = await startRun({ raw: "Gmail", ip: "2" }, { store, stages, allow: async () => true });
    expect(a.runId).toBeDefined();
    expect(b.runId).toBe(a.runId);
    release();
    await waitForRun(store, a.runId!);
  });

  test("returns a cached version under 30 days old unless forced", async () => {
    const store = createMemoryStore();
    await store.saveVersion({ ...google, id: "r_cached", createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString() });
    const cached = await startRun({ raw: "gmail", ip: "1" }, { store, stages: stubStages(), allow: async () => true });
    expect(cached).toEqual({ reportId: "r_cached" });
    const forced = await startRun({ raw: "gmail", ip: "1", force: true }, { store, stages: stubStages(), allow: async () => true });
    expect(forced.runId).toBeDefined();
    await waitForRun(store, forced.runId!);
  });

  test("a goal reuses the cached guide instead of starting a new investigation", async () => {
    const store = createMemoryStore();
    await store.saveVersion({ ...google, id: "r_cached", createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString() });
    const withGoal = await startRun({ raw: "gmail", intent: "Send follow-up emails", ip: "1" }, { store, stages: stubStages(), allow: async () => true });
    expect(withGoal).toEqual({ reportId: "r_cached" });
    const forced = await startRun({ raw: "gmail", intent: "Send follow-up emails", ip: "1", force: true }, { store, stages: stubStages(), allow: async () => true });
    expect(forced.runId).toBeDefined();
    await waitForRun(store, forced.runId!);
  });

  test("rate limited", async () => {
    const store = createMemoryStore();
    const r = await startRun({ raw: "linear", ip: "1" }, { store, stages: stubStages(), allow: async () => false });
    expect(r).toEqual({ reason: "rate-limited" });
  });
});

describe("composeVersion", () => {
  const base = { app, composio: { managed: "yes" as const, toolkitSlug: "gmail" }, sources, links: {} };
  test("high confidence when launch-critical claims are documented", () => {
    const d = structuredClone(draft);
    for (const r of d.requirements) {
      r.cost = undefined;
      r.rejectionReasons = undefined;
    }
    expect(composeVersion({ ...base, draft: d, complete: true }).confidence).toBe("high");
  });
  test("medium when some are community-only", () => {
    expect(composeVersion({ ...base, draft, complete: true }).confidence).toBe("medium");
  });
  test("keeps the ways Composio can connect the app", () => {
    const v = composeVersion({ ...base, composio: { ...base.composio, authSchemes: ["OAUTH2", "API_KEY"] }, draft, complete: true });
    expect(v.composio.authSchemes).toEqual(["OAUTH2", "API_KEY"]);
  });
  test("low for incomplete runs", () => {
    expect(composeVersion({ ...base, draft, complete: false }).confidence).toBe("low");
  });
});
