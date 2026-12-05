import fs from "node:fs";
import path from "node:path";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";

let cache: ReportVersion[] | null = null;

/** Seeded guides committed under data/seeded (read once per process). */
export function loadSeeded(dir = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "seeded")): ReportVersion[] {
  if (cache) return cache;
  if (!fs.existsSync(dir)) return (cache = []);
  cache = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ReportVersionSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))));
  return cache;
}
