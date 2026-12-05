/**
 * Batch-generate guides: pnpm generate --apps <file> [--concurrency 2]
 * <file> is a JSON array of app names/URLs, or one per line. Needs OPENAI_API_KEY, and Upstash
 * credentials so results persist (the in-memory store disappears when this script exits).
 */
import fs from "node:fs";
import path from "node:path";
import { generateAll } from "../src/lib/batch";
import { startRun } from "../src/lib/pipeline/run";
import { defaultStages } from "../src/lib/pipeline/stages";
import { getStore, hasRedis } from "../src/lib/store";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const file = arg("apps");
  if (!file) throw new Error("Usage: pnpm generate --apps <file> [--concurrency 2]");
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set.");
  if (!hasRedis()) console.warn("Warning: no Upstash credentials; results will not persist after this script exits.");
  const raw = fs.readFileSync(file, "utf8").trim();
  const apps: string[] = raw.startsWith("[") ? JSON.parse(raw) : raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const stress: string[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "stress-test.json"), "utf8")).apps;
  const store = getStore();
  const stages = defaultStages();

  const rows = await generateAll(apps, {
    concurrency: Number(arg("concurrency") ?? 2),
    stress,
    start: (input) => startRun({ ...input, ip: "batch" }, { store, stages, allow: async () => true }),
    wait: async (runId) => {
      for (;;) {
        const run = await store.getRun(runId);
        if (run && run.status !== "running") return run;
        await new Promise((r) => setTimeout(r, 2000));
      }
    },
  });
  console.table(rows);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
