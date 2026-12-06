import { evidenceSummary, splitUnknowns } from "./derive";
import { ratingOf } from "./format";
import { chooseRoute, selectPath, startsWithoutOwnApp } from "./route";
import type { ReportVersion } from "./schema";

/** What a public launch needs, grouped from each guide's launch status. */
const LAUNCH_GROUPS = [
  { key: "self-serve", label: "No review to launch", statuses: ["self-serve"] },
  { key: "requires-review", label: "A provider review first", statuses: ["requires-review"] },
  { key: "partner-only", label: "Partner approval first", statuses: ["partner-only"] },
  { key: "no-oauth", label: "No OAuth for outside developers", statuses: ["api-keys-only", "no-public-api"] },
  { key: "unconfirmed", label: "Not confirmed", statuses: ["unconfirmed"] },
] as const;

export type LibraryStats = {
  total: number;
  handChecked: number;
  /** Guides whose answer is "start today": Composio runs the OAuth app, or connects with an API key. */
  startToday: number;
  launch: { key: string; label: string; count: number }[];
  ratings: { label: string; count: number }[];
  /** The longest stated waits on each guide's default path, longest first. */
  longestWaits: { id: string; name: string; minDays: number; maxDays: number; untimed: number }[];
  /** Guides whose default path has a step that waits on someone with no stated timeline. */
  untimed: number;
  /** Open questions and statements the fact-check couldn't back up are counted apart, as each guide does. */
  evidence: { tested: number; documented: number; community: number; open: number; unbacked: number };
};

/**
 * Totals across the library, each counted on the path a guide opens on (the one its road and the home
 * list show), so the numbers here match what a reader sees on each guide.
 */
export function libraryStats(guides: ReportVersion[], waits = 5): LibraryStats {
  const rows = guides.map((g) => {
    const path = selectPath(g);
    return { g, path, route: chooseRoute(g, path.combos[0]), ev: evidenceSummary(g) };
  });
  const tally = (labels: string[]) =>
    [...labels.reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map<string, number>())].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  return {
    total: guides.length,
    handChecked: guides.filter((g) => g.seeded).length,
    startToday: rows.filter((r) => startsWithoutOwnApp(r.route)).length,
    launch: LAUNCH_GROUPS.map((grp) => ({ key: grp.key, label: grp.label, count: guides.filter((g) => (grp.statuses as readonly string[]).includes(g.status.launch)).length })).filter((grp) => grp.count > 0),
    ratings: tally(rows.map((r) => ratingOf(r.path).label)),
    longestWaits: rows
      .filter((r) => r.path.waitKnown.max > 0)
      .map((r) => ({ id: r.g.id, name: r.g.app.name, minDays: r.path.waitKnown.min, maxDays: r.path.waitKnown.max, untimed: r.path.waitOpen }))
      .sort((a, b) => b.maxDays - a.maxDays)
      .slice(0, waits),
    untimed: rows.filter((r) => r.path.waitOpen > 0).length,
    evidence: rows.reduce(
      (a, { g, ev }) => {
        const u = splitUnknowns(g.unknowns);
        return { tested: a.tested + ev.tested, documented: a.documented + ev.documented, community: a.community + ev.community, open: a.open + u.open.length, unbacked: a.unbacked + u.unbacked.length };
      },
      { tested: 0, documented: 0, community: 0, open: 0, unbacked: 0 },
    ),
  };
}
