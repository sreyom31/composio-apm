import { beforeEach, describe, expect, test } from "vitest";
import { GET } from "@/app/api/runs/[runId]/events/route";
import { createMemoryStore } from "@/lib/store/memory";
import type { Store } from "@/lib/store/types";

const g = globalThis as unknown as { __store?: Store };
let store: Store;

beforeEach(() => {
  store = createMemoryStore();
  g.__store = store;
});

async function readAll(res: Response): Promise<{ id: number; type: string }[]> {
  const text = await res.text();
  return text
    .split("\n\n")
    .filter((b) => b.includes("data:"))
    .map((b) => {
      const id = Number(/^id: (\d+)/m.exec(b)?.[1]);
      const data = JSON.parse(/^data: (.*)$/m.exec(b)![1]);
      return { id, type: data.type };
    });
}

describe("GET /api/runs/[runId]/events", () => {
  test("resumes after Last-Event-ID without duplicates", async () => {
    const now = new Date().toISOString();
    await store.createRun({ id: "r1", slug: "x", input: "x", status: "done", startedAt: now, heartbeatAt: now });
    for (let i = 0; i < 4; i++) await store.appendEvent("r1", { type: "stage", message: `s${i}` });
    await store.appendEvent("r1", { type: "done", message: "done", data: { reportId: "r_1" } });
    const res = await GET(new Request("http://x/api/runs/r1/events", { headers: { "last-event-id": "3" } }), {
      params: Promise.resolve({ runId: "r1" }),
    });
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const events = await readAll(res);
    expect(events.map((e) => e.id)).toEqual([4, 5]);
  });

  test("marks a run with a stale heartbeat incomplete", async () => {
    const old = new Date(Date.now() - 120_000).toISOString();
    await store.createRun({ id: "r2", slug: "x", input: "x", status: "running", startedAt: old, heartbeatAt: old });
    const res = await GET(new Request("http://x/api/runs/r2/events?from=0"), { params: Promise.resolve({ runId: "r2" }) });
    const events = await readAll(res);
    expect(events[events.length - 1].type).toBe("incomplete");
    expect((await store.getRun("r2"))?.status).toBe("incomplete");
  });

  test("unknown run is 404", async () => {
    const res = await GET(new Request("http://x/api/runs/nope/events"), { params: Promise.resolve({ runId: "nope" }) });
    expect(res.status).toBe(404);
  });
});
