import Link from "next/link";
import type { ReactNode } from "react";
import { evidenceSummary, splitUnknowns } from "@/lib/report/derive";
import { formatDate } from "@/lib/report/format";
import type { ReportVersion } from "@/lib/report/schema";
import { JumpLink } from "./JumpLink";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const chip = "rounded-full px-2.5 py-0.5";

/**
 * How much to trust the guide, as counts a skimmer can take in: what we tested, what the provider's
 * docs say, what rests on our reading, and what is still open. Each count is what the page lists.
 */
export function TrustLine({ report, draft }: { report: ReportVersion; draft?: boolean }) {
  const s = evidenceSummary(report);
  const { open, unbacked } = splitUnknowns(report.unknowns);
  const unverified = Math.max(0, s.unknown - report.unknowns.length);
  return (
    <ul data-testid="trust-line" aria-label="How this guide was checked" className="flex flex-wrap gap-1.5 text-xs text-zinc-700">
      {draft && <li className={`${chip} bg-amber-50 text-amber-900`}>Draft, still being checked</li>}
      <li className={s.tested > 0 ? `${chip} bg-violet-100 font-medium text-violet-900` : `${chip} bg-zinc-100`}>{s.tested > 0 ? `${s.tested} tested by us` : "Nothing tested by us yet"}</li>
      <li className={`${chip} bg-sky-100 text-sky-900`}>{s.documented} from the provider&apos;s docs</li>
      {s.community > 0 && <li className={`${chip} bg-zinc-100`}>{s.community} from developer posts</li>}
      {unverified > 0 && <li className={`${chip} bg-zinc-100`}>{unverified} unverified</li>}
      {open.length > 0 && (
        <li className={`${chip} bg-zinc-100`}>
          <JumpLink to="unknowns" className="underline decoration-dotted underline-offset-4">
            {plural(open.length, "open question")}
          </JumpLink>
        </li>
      )}
      {unbacked.length > 0 && (
        <li className={`${chip} bg-zinc-100`}>
          <JumpLink to="unknowns" className="underline decoration-dotted underline-offset-4">
            {plural(unbacked.length, "statement")} we couldn&apos;t back up
          </JumpLink>
        </li>
      )}
    </ul>
  );
}

export function Header({ report, actions, draft }: { report: ReportVersion; actions?: ReactNode; draft?: boolean }) {
  return (
    <header className="grid gap-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {/* A draft renders inside the investigation room, whose sidebar already links home. */}
        {!draft && (
          <Link href="/" className="mb-3 inline-block text-sm text-zinc-500 hover:text-zinc-900 print:hidden">
            ← All guides
          </Link>
        )}
        <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase">{draft ? "Guide being written" : "OAuth setup guide"}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{report.app.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {report.app.domain} · {formatDate(report.createdAt)}
          {report.seeded && <span className="font-medium text-violet-700"> · checked by hand</span>}
          {!draft && !report.complete && " · partial guide: the investigation stopped early"}
        </p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2 print:hidden">{actions}</div>}
      </div>
      <TrustLine report={report} draft={draft} />
    </header>
  );
}
