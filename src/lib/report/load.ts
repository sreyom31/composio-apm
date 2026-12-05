import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getStore } from "@/lib/store";
import { ReportVersionSchema, type ReportVersion } from "./schema";

const FIXTURES: Record<string, string> = { "fixture-google": "google.json", "fixture-xero": "xero-like.json" };

/** A stored report version; in development, also the test fixtures (for the design mock). */
export async function loadReport(id: string): Promise<ReportVersion | null> {
  if (process.env.NODE_ENV !== "production" && FIXTURES[id]) {
    const file = path.join(/* turbopackIgnore: true */ process.cwd(), "tests", "fixtures", FIXTURES[id]);
    return ReportVersionSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  }
  return getStore().getVersion(id);
}
