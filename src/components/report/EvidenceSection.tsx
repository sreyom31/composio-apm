import type { ReportVersion } from "@/lib/report/schema";
import { Section } from "./ui";

export function EvidenceSection({ report }: { report: ReportVersion }) {
  const groups = [
    { title: "Official documentation", items: report.sources.filter((s) => s.kind === "official") },
    { title: "Developer community", items: report.sources.filter((s) => s.kind === "community") },
  ];
  return (
    <>
      <Section id="unknowns" title="What we couldn't establish">
        {report.unknowns.length === 0 ? (
          <p className="text-sm text-zinc-600">Every statement on this page has a source.</p>
        ) : (
          <ul className="grid gap-2">
            {report.unknowns.map((u) => (
              <li key={u.question} className="rounded-lg border border-dashed border-zinc-300 p-3 text-sm">
                <p className="font-medium">{u.question}</p>
                <p className="text-zinc-600">{u.why}</p>
                <p className="mt-1 text-zinc-800">How to find out: {u.howToSettle}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="sources" title="Sources">
        <p className="mb-2 text-sm text-zinc-600">
          Labels: <span className="font-medium">Tested</span> means we did it ourselves; <span className="font-medium">Documented</span> means the provider&apos;s docs say so, with a quote we checked; <span className="font-medium">Community-reported</span> comes from dated developer posts.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map((g) => (
            <div key={g.title}>
              <h3 className="mb-1 text-sm font-medium">{g.title}</h3>
              {g.items.length === 0 ? (
                <p className="text-sm text-zinc-500">None</p>
              ) : (
                <ul className="grid gap-1 text-sm">
                  {g.items.map((s) => (
                    <li key={s.id} className="break-all">
                      <span className="text-zinc-400">{s.id} </span>
                      <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                        {s.title || s.url}
                      </a>
                      <span className="text-zinc-500"> · fetched {s.fetchedAt.slice(0, 10)}{s.postedAt ? ` · posted ${s.postedAt}` : ""}</span>
                      {s.link && !s.link.ok && <span className="text-rose-700"> · link no longer works</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
