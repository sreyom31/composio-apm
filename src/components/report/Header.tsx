import type { ReactNode } from "react";
import { evidenceSummary } from "@/lib/report/derive";
import type { ReportVersion } from "@/lib/report/schema";

const COMPOSIO_TEXT = { yes: "Composio-managed", no: "Bring your own app", unknown: "Composio status unknown" } as const;

export function Header({ report, actions, draft }: { report: ReportVersion; actions?: ReactNode; draft?: boolean }) {
  const s = evidenceSummary(report);
  return (
    <header className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{draft ? "Guide being written" : "OAuth readiness report"}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{report.app.name}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {report.app.domain} · version of {report.createdAt.slice(0, 10)} · {COMPOSIO_TEXT[report.composio.managed]} ·{" "}
          {draft ? "draft, still being checked" : `${report.confidence} confidence`}{!draft && !report.complete && " · incomplete run"}
          {report.seeded && " · verified guide"}
        </p>
        <p data-testid="evidence-strip" className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <span className="text-violet-800">{s.tested} tested</span>
          <span className="text-sky-800">{s.documented} documented</span>
          <span className="text-zinc-700">{s.community} community</span>
          <span className="text-zinc-500">{s.unknown} couldn&apos;t establish</span>
        </p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2 print:hidden">{actions}</div>}
    </header>
  );
}
