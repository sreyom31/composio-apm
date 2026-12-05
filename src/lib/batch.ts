import { normalizeInput } from "./pipeline/normalize";
import type { StartResult } from "./pipeline/run";
import type { RunRecord } from "./store/types";

export type BatchRow = { slug: string; reportId?: string; status: string };

/** Generate guides for many apps with bounded concurrency; never seeds stress-test apps (spec 11.3). */
export async function generateAll(
  apps: string[],
  deps: {
    start: (input: { raw: string; force?: boolean }) => Promise<StartResult>;
    wait: (runId: string) => Promise<RunRecord>;
    concurrency: number;
    stress: string[];
  },
): Promise<BatchRow[]> {
  const rows: BatchRow[] = apps.map((a) => ({ slug: normalizeInput(a).slug, status: "pending" }));
  let next = 0;
  const worker = async () => {
    while (next < apps.length) {
      const i = next++;
      const row = rows[i];
      if (deps.stress.includes(row.slug)) {
        row.status = "skipped (stress-test app)";
        continue;
      }
      try {
        const started = await deps.start({ raw: apps[i] });
        if (started.reason) row.status = started.reason;
        else if (started.reportId) Object.assign(row, { status: "cached", reportId: started.reportId });
        else if (started.runId) {
          const run = await deps.wait(started.runId);
          Object.assign(row, { status: run.status, reportId: run.reportId });
        }
      } catch (e) {
        row.status = `failed: ${(e as Error).message}`;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(deps.concurrency, apps.length)) }, worker));
  return rows;
}
