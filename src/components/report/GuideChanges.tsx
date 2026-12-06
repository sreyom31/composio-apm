import Link from "next/link";
import { formatDate, ratingOf } from "@/lib/report/format";
import { chooseRoute, selectPath } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import { roadStops } from "./Road";

export type Change = { what: string; before: string; after: string };
export type ChangesSince = { previous: { id: string; createdAt: string }; changes: Change[] };

/**
 * The version a reader would have seen before this one: the newest earlier version that is complete and
 * has no custom goal (what the site shows for the app). Hand-checked guides aren't compared with the
 * agent's drafts, which they were written to correct.
 */
export function previousVersion(current: ReportVersion, versions: ReportVersion[]): ReportVersion | undefined {
  if (current.seeded) return undefined;
  return versions
    .filter((v) => v.id !== current.id && v.complete && !v.intent && !v.seeded && v.createdAt < current.createdAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const KEY = new Set(["API_KEY", "BEARER_TOKEN"]);

/** What a skimmer reads, as labelled values: the answer, the rating, the road's stops, the key option, confidence. */
function facts(version: ReportVersion, appName: string): [string, string][] {
  // Both versions are read under one name, so the agent spelling the app differently isn't a change.
  const v = { ...version, app: { ...version.app, name: appName } };
  const path = selectPath(v);
  const stops = roadStops(chooseRoute(v, path.combos[0]), path, appName);
  const stop = (pick: (label: string) => boolean) => stops.find((s) => pick(s.label))?.value ?? "None";
  const auth = v.composio.authSchemes;
  return [
    ["Answer", chooseRoute(v, path.combos[0]).verdict.title],
    ["Rating", ratingOf(path).label],
    ["Your work", stop((l) => l === "Your work")],
    [`Waiting on ${appName}`, stop((l) => l.startsWith("Waiting"))],
    ["Arrival", stop((l) => l === "Arrival")],
    ["Composio accepts an API key", !auth?.length ? "Not recorded" : auth.some((s) => KEY.has(s)) ? "Yes" : "No"],
    ["Confidence", cap(v.confidence)],
  ];
}

/** What differs between two versions of a guide, as "what: before → after". */
export function guideChanges(prev: ReportVersion, next: ReportVersion): Change[] {
  const before = facts(prev, next.app.name);
  return facts(next, next.app.name).flatMap(([what, after], i) => (before[i][1] !== after ? [{ what, before: before[i][1], after }] : []));
}

/** One line under the guide's header: what changed since the previous check, folded, or that nothing did. */
export function GuideChanges({ previous, changes }: ChangesSince) {
  const date = formatDate(previous.createdAt);
  const link = (
    <Link href={`/r/${previous.id}`} className="underline underline-offset-4">
      Open that version
    </Link>
  );
  if (changes.length === 0) {
    return (
      <p data-testid="guide-changes" className="text-xs text-zinc-500">
        Rechecked: same answer as the previous check ({date}). {link}
      </p>
    );
  }
  return (
    <details data-testid="guide-changes" className="text-sm text-zinc-700">
      <summary className="cursor-pointer text-xs text-zinc-500">
        Changed since the previous check ({date}): {changes.length} {changes.length === 1 ? "thing" : "things"}
      </summary>
      <ul className="mt-2 grid gap-1 rounded-lg border border-zinc-200 bg-white px-4 py-3">
        {changes.map((c) => (
          <li key={c.what}>
            <span className="text-zinc-500">{c.what}:</span> {c.before} → <span className="font-medium text-zinc-900">{c.after}</span>
          </li>
        ))}
        <li className="mt-1 text-xs text-zinc-500">
          Each check is a fresh investigation, so a change means the provider changed something, or the agent found something different this time. {link}.
        </li>
      </ul>
    </details>
  );
}
