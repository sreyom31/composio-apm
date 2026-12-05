import type { ReportVersion } from "@/lib/report/schema";
import { Section } from "./ui";

export function OutgrowPanel({ report }: { report: ReportVersion }) {
  const reasons = report.composio.outgrowReasons ?? [];
  return (
    <Section id="outgrow" title="When you'll outgrow the managed app">
      <p className="mb-2 text-sm text-zinc-600">Composio suggests your own OAuth app when any of these matter to you.</p>
      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {reasons.map((r) => (
          <li key={r.reason} className={r.relevant ? "text-zinc-900" : "text-zinc-400"}>
            <span aria-hidden>{r.relevant ? "● " : "○ "}</span>
            {r.reason}
            {r.note && <span className="text-zinc-600"> — {r.note}</span>}
            <span className="sr-only">{r.relevant ? " (likely relevant)" : " (probably not relevant)"}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
