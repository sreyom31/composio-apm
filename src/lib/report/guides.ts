import "server-only";
import { getStore } from "@/lib/store";
import { loadSeeded } from "@/lib/store/seeded";
import type { ReportVersion } from "./schema";

/** Every guide the site shows: hand-checked ones, then the latest complete version the agent wrote for each other app. */
export async function allGuides(): Promise<ReportVersion[]> {
  const seeded = loadSeeded();
  const store = getStore();
  const slugs = (await store.listSlugsWithVersions()).filter((s) => !seeded.some((g) => g.app.slug === s));
  const generated = (await Promise.all(slugs.map((s) => store.latestForSlug(s)))).filter((v): v is ReportVersion => !!v && v.complete);
  return [...seeded, ...generated];
}
