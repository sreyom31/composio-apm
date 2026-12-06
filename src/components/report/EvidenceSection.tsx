import { formatDate } from "@/lib/report/format";
import type { ReportVersion, Unknown } from "@/lib/report/schema";
import { Disclosure, Section } from "./ui";

/** Unknowns our own checks created: a statement the cited source didn't back up (see checks.ts, condition-check.ts). */
const isUnbacked = (u: Unknown) => /doesn't support this|couldn't find this in the source/i.test(u.why);

export function OpenQuestions({ report }: { report: ReportVersion }) {
  const unbacked = report.unknowns.filter(isUnbacked);
  const open = report.unknowns.filter((u) => !isUnbacked(u));
  return (
    <Section id="unknowns" title="What we couldn't establish">
      {report.unknowns.length === 0 ? (
        <p className="text-sm text-zinc-600">Nothing open: every statement on this page has a source or is labelled Unverified.</p>
      ) : (
        <div className="grid gap-5">
          {open.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-zinc-900">Open questions</h3>
              <ul className="grid gap-2">
                {open.map((u) => (
                  <li key={u.question} className="rounded-lg border border-dashed border-zinc-300 bg-white p-3.5 text-sm">
                    <p className="font-medium text-zinc-900">{u.question}</p>
                    <p className="mt-0.5 text-zinc-600">{u.why}</p>
                    <p className="mt-1 text-zinc-800">
                      <span className="text-zinc-500">How to find out:</span> {u.howToSettle}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {unbacked.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-zinc-900">Statements we couldn&apos;t back up</h3>
              <p className="mb-2 text-sm text-zinc-600">
                The agent wrote these, but the source it cited doesn&apos;t say so. We took them out of the steps; treat them as unconfirmed.
              </p>
              <ul className="grid gap-2">
                {unbacked.map((u) => (
                  <li key={u.question} className="rounded-lg border border-dashed border-zinc-300 bg-white p-3.5 text-sm text-zinc-700">
                    {u.question}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

export function SourcesList({ report }: { report: ReportVersion }) {
  const groups = [
    { title: "Provider documentation", items: report.sources.filter((s) => s.kind === "official") },
    { title: "Developer community", items: report.sources.filter((s) => s.kind === "community") },
  ].filter((g) => g.items.length);
  return (
    <Disclosure id="sources" title="Sources" hint={`${report.sources.length} pages read on ${formatDate(report.createdAt)}`}>
      <div className="grid gap-4 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.title}>
            <h3 className="mb-1 text-sm font-medium">{g.title}</h3>
            <ul className="grid gap-1.5 text-sm">
              {g.items.map((s) => (
                <li key={s.id} className="break-words">
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    {s.title || s.url}
                  </a>
                  {s.postedAt && <span className="text-zinc-500"> · posted {formatDate(s.postedAt)}</span>}
                  {s.link && !s.link.ok && <span className="text-rose-700"> · link no longer works</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Disclosure>
  );
}
