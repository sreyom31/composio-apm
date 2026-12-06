import Link from "next/link";
import { roadStops } from "@/components/report/Road";
import { DifficultyPill } from "@/components/report/ui";
import { orderRank } from "@/lib/report/derive";
import { chooseRoute, selectPath } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Two numbers from the guide's road: what you can do today, or your work and the wait. */
function summary(g: ReportVersion): { text: string; path: ReturnType<typeof selectPath> } {
  const path = selectPath(g);
  const stops = roadStops(chooseRoute(g, path.combos[0]), path, g.app.name);
  const work = stops.find((s) => s.label === "Your work")?.value ?? "";
  const wait = stops.find((s) => s.label.startsWith("Waiting"))?.value ?? "";
  if (stops[0]?.label === "Today") return { text: `10 min today · own app ${lower(work)}`, path };
  return { text: `${work} · ${wait === "None" ? "no wait" : `${lower(wait)} wait`}`, path };
}

/** Every saved guide as one line: name, two numbers, and a rating that names its cause. */
export function GuideList({ guides }: { guides: ReportVersion[] }) {
  const rows = guides
    .map((g) => ({ g, ...summary(g) }))
    .sort((a, b) => Number(b.g.seeded) - Number(a.g.seeded) || orderRank(a.path) - orderRank(b.path));
  return (
    <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
      {rows.map(({ g, text, path }) => (
        <li key={g.id} className="min-w-0 border-t border-zinc-200">
          <Link href={`/r/${g.id}`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-zinc-50">
            <span className="min-w-0">
              <span className="font-medium text-zinc-900">{g.app.name}</span> <span className="text-zinc-500">{text}</span>
              {g.seeded && <span className="block text-xs text-violet-800">Checked by hand</span>}
            </span>
            <span data-testid="row-rating" className="shrink-0">
              <DifficultyPill path={path} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
