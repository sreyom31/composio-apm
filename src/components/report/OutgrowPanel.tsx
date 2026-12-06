import { sentence } from "@/lib/report/format";
import type { ReportVersion } from "@/lib/report/schema";

/** Why you'd register your own app even though Composio's works: the reasons that apply first. */
export function OutgrowPanel({ report }: { report: ReportVersion }) {
  const reasons = report.composio.outgrowReasons ?? [];
  const relevant = reasons.filter((r) => r.relevant);
  const rest = reasons.filter((r) => !r.relevant);
  if (!reasons.length) return null;
  const item = (r: (typeof reasons)[number]) => (
    <li key={r.reason} className="text-sm">
      <span className="font-medium text-zinc-900">{r.reason}</span>
      {r.note && <span className="text-zinc-600"> {sentence(r.note)}</span>}
    </li>
  );
  return (
    <details className="mb-5 rounded-lg border border-zinc-200 bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm">
        <span className="font-medium text-zinc-900">When you&apos;d want your own app</span>
        <span className="text-zinc-500"> · {relevant.length ? `${relevant.length} of ${reasons.length} reasons likely apply to you` : "none of the usual reasons apply to you"}</span>
      </summary>
      <div className="grid gap-3 border-t border-zinc-200 px-4 py-3">
        {relevant.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium tracking-wide text-emerald-800 uppercase">Applies to you</p>
            <ul className="grid gap-1.5">{relevant.map(item)}</ul>
          </div>
        )}
        {rest.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium tracking-wide text-zinc-500 uppercase">Probably doesn&apos;t apply</p>
            <ul className="grid gap-1.5 opacity-70">{rest.map(item)}</ul>
          </div>
        )}
      </div>
    </details>
  );
}
