import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { guideChanges, previousVersion } from "@/components/report/GuideChanges";
import { ReportClient } from "@/components/report/ReportClient";
import { choicesFromPathId } from "@/lib/report/derive";
import { formatEffort, ratingOf } from "@/lib/report/format";
import { loadReport } from "@/lib/report/load";
import { toClientReport } from "@/lib/report/public";
import { chooseRoute, selectPath } from "@/lib/report/route";
import { getStore } from "@/lib/store";
import { loadSeeded } from "@/lib/store/seeded";

type Props = { params: Promise<{ reportId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { reportId } = await params;
  const { path } = await searchParams;
  // The store client reads the clock, so load the guide at request time (as ReportLoader does).
  await io();
  const report = await loadReport(reportId);
  if (!report) return { title: "Guide not found" };
  const choices = typeof path === "string" ? choicesFromPathId(report, path) : undefined;
  const p = selectPath(report, choices);
  const route = chooseRoute(report, p.combos[0]);
  const label = ratingOf(p).label;
  // Lower-case the first letter only, so a label keeps any name inside it.
  const own = `${label[0].toLowerCase()}${label.slice(1)}, ${formatEffort(p.handsOn, p).replace(" · ", ", ")}`;
  return {
    title:
      route.case === "A"
        ? `${report.app.name} OAuth setup: start today on Composio's app (own app: ${own})`
        : route.case === "key"
          ? `${report.app.name} setup: start today with an API key (own OAuth app: ${own})`
          : `${report.app.name} OAuth setup: ${own}`,
    description: route.recommendation,
  };
}

async function ReportLoader({ params, searchParams }: Props) {
  const { reportId } = await params;
  const { path, goal } = await searchParams;
  // The store client reads the clock; render this part per request, not into the static shell.
  await io();
  const report = await loadReport(reportId);
  if (!report) notFound();
  // A guide the agent wrote alone points to the hand-checked one for the same app, if there is one.
  const checked = report.seeded ? undefined : loadSeeded().find((v) => v.app.slug === report.app.slug && v.id !== report.id);
  // What changed since the version a reader would have seen before this one.
  const prev = previousVersion(report, await getStore().versionsForSlug(report.app.slug));
  return (
    <ReportClient
      report={toClientReport(report)}
      pathId={typeof path === "string" ? path : undefined}
      goal={typeof goal === "string" && goal.trim().length >= 3 ? goal.trim().slice(0, 500) : undefined}
      handChecked={checked && { id: checked.id, checkedAt: checked.createdAt, corrections: checked.corrections?.length ?? 0 }}
      changes={prev && { previous: { id: prev.id, createdAt: prev.createdAt }, changes: guideChanges(prev, report) }}
    />
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-6 py-12 text-sm text-zinc-500">Loading guide…</p>}>
      <ReportLoader {...props} />
    </Suspense>
  );
}
