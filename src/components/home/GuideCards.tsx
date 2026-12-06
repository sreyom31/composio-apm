import Link from "next/link";
import { DifficultyPill } from "@/components/report/ui";
import { evidenceSummary } from "@/lib/report/derive";
import { formatEffort } from "@/lib/report/format";
import { chooseRoute, selectPath, startsWithoutOwnApp } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";

const ORDER = ["easy", "moderate", "hard", "unclear", "blocked"];

/** Guides, easiest first: the verdict, your own app's effort, and where the evidence comes from. */
export function GuideCards({ guides }: { guides: ReportVersion[] }) {
  const rows = guides
    .map((g) => ({ g, path: selectPath(g), route: chooseRoute(g), ev: evidenceSummary(g) }))
    .sort((a, b) => Number(b.g.seeded) - Number(a.g.seeded) || ORDER.indexOf(a.path.difficulty) - ORDER.indexOf(b.path.difficulty));
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rows.map(({ g, path, route, ev }) => {
        const effort = formatEffort(path.handsOn, path.wait);
        return (
          <li key={g.id}>
            <Link href={`/r/${g.id}`} className="flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-900">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{g.app.name}</p>
                <DifficultyPill d={path.difficulty} />
              </div>
              <p className="mt-1 text-sm text-zinc-700">
                {route.case === "A" ? "Start today on Composio's app. " : route.case === "key" ? "Start today with an API key. " : null}
                {startsWithoutOwnApp(route) ? `Your own app: ${effort}.` : `${effort}.`}
              </p>
              <p className="mt-auto pt-3 text-xs text-zinc-500">
                {g.seeded ? <span className="text-violet-800">Checked by hand · {ev.tested} tested</span> : "Written by the agent"} · {ev.documented} from official docs
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
