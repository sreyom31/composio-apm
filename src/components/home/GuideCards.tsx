import Link from "next/link";
import { DifficultyPill } from "@/components/report/ui";
import { evidenceSummary } from "@/lib/report/derive";
import { formatDays, formatMinutes } from "@/lib/report/format";
import { chooseRoute, selectPath } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";

const ORDER = ["easy", "moderate", "hard", "unclear", "blocked"];

/** Seeded guides, easiest to hardest, each with its verdict and evidence level. */
export function GuideCards({ guides }: { guides: ReportVersion[] }) {
  const rows = guides
    .map((g) => {
      const hardest = selectPath(g);
      return { g, path: hardest, route: chooseRoute(g), ev: evidenceSummary(g) };
    })
    .sort((a, b) => ORDER.indexOf(a.path.difficulty) - ORDER.indexOf(b.path.difficulty));
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rows.map(({ g, path, route, ev }) => (
        <li key={g.id}>
          <Link href={`/r/${g.id}`} className="block h-full rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-900">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{g.app.name}</p>
              <DifficultyPill d={path.difficulty} />
            </div>
            <p className="mt-1 line-clamp-2 text-sm text-zinc-700">{route.recommendation}</p>
            <p className="mt-2 text-xs text-zinc-500">
              {path.label}: {formatMinutes(path.handsOn)} hands-on, {formatDays(path.wait)} waiting
            </p>
            <p className="mt-1 text-xs text-violet-800">
              Verified guide · {ev.tested} tested · {ev.documented} documented
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
