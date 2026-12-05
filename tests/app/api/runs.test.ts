import { beforeEach, describe, expect, test } from "vitest";
import { POST } from "@/app/api/runs/route";
import { createMemoryStore } from "@/lib/store/memory";
import type { Store } from "@/lib/store/types";

const g = globalThis as unknown as { __store?: Store };
let store: Store;
beforeEach(() => {
  store = createMemoryStore();
  g.__store = store;
});
const post = (body: unknown, ip = "9.9.9.9") =>
  POST(new Request("http://x/api/runs", { method: "POST", headers: { "content-type": "application/json", "fly-client-ip": ip }, body: JSON.stringify(body) }));

describe("POST /api/runs", () => {
  test("a slug from the library is kept for the run", async () => {
    const res = await post({ input: "Google Calendar", slug: "googlecalendar" });
    const { runId } = await res.json();
    expect((await store.getRun(runId))?.slug).toBe("googlecalendar");
  });

  test("retryOf re-runs the original input, goal and slug", async () => {
    const now = new Date().toISOString();
    await store.createRun({ id: "run_abc123def456", slug: "googlecalendar", input: "Google Calendar", intent: "Book meetings", status: "incomplete", startedAt: now, heartbeatAt: now });
    const res = await post({ retryOf: "run_abc123def456" });
    const { runId } = await res.json();
    const r = await store.getRun(runId);
    expect(r).toMatchObject({ slug: "googlecalendar", input: "Google Calendar", intent: "Book meetings" });
  });

  test("retryOf an unknown run is a 404", async () => {
    expect((await post({ retryOf: "run_000000000000" })).status).toBe(404);
  });
});
