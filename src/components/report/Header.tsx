import Link from "next/link";
import type { ReactNode } from "react";
import { evidenceSummary, splitUnknowns } from "@/lib/report/derive";
import { formatDate } from "@/lib/report/format";
import type { ReportVersion } from "@/lib/report/schema";
import { LabelLegend } from "./ui";

export function Header({ report, actions, draft }: { report: ReportVersion; actions?: ReactNode; draft?: boolean }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {/* A draft renders inside the investigation room, whose sidebar already links home. */}
        {!draft && (
          <Link href="/" className="mb-3 inline-block text-sm text-zinc-500 hover:text-zinc-900 print:hidden">
            ← All guides
          </Link>
        )}
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{draft ? "Guide being written" : "OAuth setup guide"}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{report.app.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {report.app.domain} · {formatDate(report.createdAt)}
          {report.seeded && " · checked by hand"}
          {!draft && !report.complete && " · partial guide: the investigation stopped early"}
        </p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2 print:hidden">{actions}</div>}
    </header>
  );
}

const CONFIDENCE_TEXT = {
  high: "every key step on this route has a source",
  medium: "most key steps on this route have a source",
  low: "several key steps on this route have no quote behind them yet",
} as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** How much to trust the guide, in one plain line under the answer. */
export function TrustLine({ report, draft }: { report: ReportVersion; draft?: boolean }) {
  const s = evidenceSummary(report);
  // The link counts what the section below lists under each heading, so "6 open questions" means six.
  const { open: openQuestions, unbacked } = splitUnknowns(report.unknowns);
  const open = openQuestions.length;
  const unverified = Math.max(0, s.unknown - report.unknowns.length);
  const parts = [
    `Based on ${plural(s.documented, "statement")} from the provider's docs${s.community ? ` and ${s.community} from developer posts` : ""}.`,
    s.tested ? `${s.tested} tested by us.` : "Nothing tested by us yet.",
    unverified ? `${unverified} rest on our reading only.` : "",
  ].filter(Boolean);
  return (
    <div className="text-sm text-zinc-600">
      <p data-testid="trust-line">
        {parts.join(" ")}{" "}
        {open + unbacked.length > 0 && (
          <a href="#unknowns" className="text-zinc-900 underline underline-offset-4">
            {[open > 0 && plural(open, "open question"), unbacked.length > 0 && `${plural(unbacked.length, "statement")} we couldn't back up`].filter(Boolean).join(" and ")} ↓
          </a>
        )}
        <br />
        {draft ? (
          "Draft: still being checked."
        ) : (
          <>
            Confidence: <span className="font-medium text-zinc-900">{report.confidence}</span>, {CONFIDENCE_TEXT[report.confidence]}.
          </>
        )}
      </p>
      <details className="mt-1">
        <summary className="cursor-pointer text-xs text-zinc-500 underline decoration-dotted underline-offset-4">What the labels mean</summary>
        <div className="mt-2">
          <LabelLegend />
        </div>
      </details>
    </div>
  );
}
