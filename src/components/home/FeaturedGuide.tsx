import Link from "next/link";
import { Road } from "@/components/report/Road";
import { DifficultyPill } from "@/components/report/ui";
import { chooseRoute, selectPath, startsWithoutOwnApp } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import { cn } from "@/lib/utils";

const TONE = { go: "text-emerald-900", own: "text-zinc-900", ask: "text-amber-900", blocked: "text-rose-900" } as const;

/** One real answer on the home page: the guide's verdict and its road, exactly as the guide shows them. */
export function FeaturedGuide({ guide }: { guide: ReportVersion }) {
  const path = selectPath(guide);
  const route = chooseRoute(guide, path.combos[0]);
  const app = guide.app.name;
  const v = route.verdict;
  return (
    <section aria-labelledby="featured-h" className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <p className="text-zinc-500">
          <span className="font-medium text-zinc-900">{app}</span> · example answer
          {guide.seeded && <span className="text-violet-800"> · checked by hand</span>}
        </p>
        <Link href={`/r/${guide.id}`} className="text-zinc-900 underline underline-offset-4">
          Open the {app} guide →
        </Link>
      </div>
      <p id="featured-h" className={cn("mt-1 text-xl font-semibold tracking-tight", TONE[v.tone])}>
        {v.tone === "go" && <span aria-hidden>✓ </span>}
        {v.title}
      </p>
      <div className="mt-3 mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500">
        <span>{startsWithoutOwnApp(route) ? `Road to your own ${app} app` : "Road to launch"}</span>
        <DifficultyPill path={path} />
      </div>
      <Road route={route} path={path} appName={app} notes={false} />
    </section>
  );
}
