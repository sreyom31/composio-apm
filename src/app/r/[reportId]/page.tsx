import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { ReportClient } from "@/components/report/ReportClient";
import { choicesFromPathId } from "@/lib/report/derive";
import { formatDays, formatMinutes, DIFFICULTY_LABEL } from "@/lib/report/format";
import { loadReport } from "@/lib/report/load";
import { toClientReport } from "@/lib/report/public";
import { chooseRoute, selectPath } from "@/lib/report/route";

type Props = { params: Promise<{ reportId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { reportId } = await params;
  const { path } = await searchParams;
  const report = await loadReport(reportId);
  if (!report) return { title: "Guide not found" };
  const choices = typeof path === "string" ? choicesFromPathId(report, path) : undefined;
  const p = selectPath(report, choices);
  const route = chooseRoute(report, p.combos[0]);
  const wait = formatDays(p.wait);
  const own = `${DIFFICULTY_LABEL[p.difficulty].toLowerCase()}, ${formatMinutes(p.handsOn)} of your time, ${wait === "none" ? "no wait for approval" : `${wait} waiting`}`;
  return {
    title:
      route.case === "A"
        ? `${report.app.name} OAuth setup: start today on Composio's app (own app: ${own})`
        : `${report.app.name} OAuth setup: ${own}`,
    description: route.recommendation,
  };
}

async function ReportLoader({ params, searchParams }: Props) {
  const { reportId } = await params;
  const { path } = await searchParams;
  // The store client reads the clock; render this part per request, not into the static shell.
  await io();
  const report = await loadReport(reportId);
  if (!report) notFound();
  return <ReportClient report={toClientReport(report)} pathId={typeof path === "string" ? path : undefined} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-6 py-12 text-sm text-zinc-500">Loading guide…</p>}>
      <ReportLoader {...props} />
    </Suspense>
  );
}
