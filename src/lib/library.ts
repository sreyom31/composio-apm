import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const TargetSchema = z.object({
  slug: z.string(),
  name: z.string(),
  category: z.string(),
  composioToolkit: z.string(),
  managed: z.boolean(),
});
export type Target = z.infer<typeof TargetSchema>;

let cache: Target[] | null = null;

/** The 100 library targets (data/targets.json). */
export function loadTargets(): Target[] {
  if (cache) return cache;
  const file = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "targets.json");
  cache = z.array(TargetSchema).parse(JSON.parse(fs.readFileSync(file, "utf8")));
  return cache;
}
