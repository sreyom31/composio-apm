import fs from "node:fs";
import path from "node:path";
import { ReportVersionSchema, type ReportDraft } from "@/lib/report/schema";
import { SourceRegistry } from "./registry";
import type { Stages } from "./run";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Development only, used when OPENAI_API_KEY is missing: replays the Google fixture with delays. */
export function demoStages(): Stages {
  const file = path.join(/* turbopackIgnore: true */ process.cwd(), "tests", "fixtures", "google.json");
  const fixture = ReportVersionSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  const { id: _i, createdAt: _c, complete: _p, seeded: _s, sources, corrections: _x, ...draft } = fixture;
  return {
    resolve: async (n) => {
      await wait(600);
      return { name: n.kind === "name" ? n.query : n.slug, slug: n.slug, domain: n.domain ?? `${n.slug}.com`, confidence: "high" };
    },
    composio: async () => {
      await wait(500);
      return { managed: "yes", toolkitSlug: "gmail" };
    },
    research: async (_input, onEvent) => {
      for (const s of sources) {
        await wait(1200);
        onEvent({ type: "source", message: `Read ${s.url}`, data: { id: s.id, url: s.url, kind: s.kind } });
      }
      await wait(800);
      onEvent({ type: "finding", message: "Public apps with restricted scopes need a security assessment" });
      onEvent({ type: "warning", message: "Docs say 2-3 days for brand review; a forum post reports longer" });
      return { notes: "demo", findings: [], registry: new SourceRegistry(sources), searches: 2, fetches: sources.length, timedOut: false };
    },
    write: async () => {
      await wait(2500);
      return structuredClone(draft) as ReportDraft;
    },
    conditions: async (d) => {
      await wait(1500);
      return { draft: d, verdicts: [] };
    },
    links: async (urls) => Object.fromEntries(urls.map((u) => [u, { ok: true, status: 200, checkedAt: new Date().toISOString() }])),
  };
}
