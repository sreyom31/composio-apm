import { describe, expect, test } from "vitest";
import { generateAll } from "@/lib/batch";
import type { RunRecord } from "@/lib/store/types";

const rec = (id: string, status: RunRecord["status"], reportId?: string): RunRecord => ({
  id, slug: id, input: id, status, startedAt: "", heartbeatAt: "", reportId,
});

describe("generateAll", () => {
  test("processes every app within the concurrency limit", async () => {
    let active = 0;
    let peak = 0;
    const out = await generateAll(["a", "b", "c", "d", "e"], {
      concurrency: 2,
      stress: [],
      start: async ({ raw }) => ({ runId: raw }),
      wait: async (id) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 10));
        active--;
        return rec(id, "done", `r_${id}`);
      },
    });
    expect(out.map((o) => o.status)).toEqual(["done", "done", "done", "done", "done"]);
    expect(peak).toBeLessThanOrEqual(2);
  });

  test("skips stress-test apps", async () => {
    const out = await generateAll(["xero", "linear"], { concurrency: 1, stress: ["xero"], start: async ({ raw }) => ({ runId: raw }), wait: async (id) => rec(id, "done", "r1") });
    expect(out.find((o) => o.slug === "xero")?.status).toBe("skipped (stress-test app)");
  });

  test("reports failures without throwing", async () => {
    const out = await generateAll(["a", "b"], {
      concurrency: 1,
      stress: [],
      start: async ({ raw }) => (raw === "a" ? { reason: "rate-limited" as const } : { runId: raw }),
      wait: async (id) => rec(id, "incomplete", "r_b"),
    });
    expect(out[0].status).toBe("rate-limited");
    expect(out[1]).toMatchObject({ status: "incomplete", reportId: "r_b" });
  });
});
