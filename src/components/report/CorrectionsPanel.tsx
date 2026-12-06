import { formatDate } from "@/lib/report/format";
import type { Correction } from "@/lib/report/schema";
import { Disclosure } from "./ui";

/** Where a person checked the guide by doing the setup, and what that changed. Folded: the watch-outs carry the headline. */
export function CorrectionsPanel({ corrections }: { corrections: Correction[] }) {
  return (
    <Disclosure id="corrections" title="What we tested, and where the agent was wrong" hint={`${corrections.length} ${corrections.length === 1 ? "correction" : "corrections"}`}>
      <p className="mb-2 text-sm text-zinc-600">We checked this guide by hand. Where the agent was wrong, here is what we found and changed.</p>
      <ul className="grid gap-2">
        {corrections.map((c, i) => (
          <li key={i} className="rounded-lg border border-violet-200 bg-violet-50/40 p-3 text-sm">
            <p><span className="text-zinc-500">The agent said:</span> {c.agentSaid}</p>
            <p><span className="text-zinc-500">We found:</span> {c.foundInstead}</p>
            <p className="text-zinc-500">
              Basis: {c.basis.kind === "tested" ? `tested ${formatDate(c.basis.at)} — ${c.basis.observed}` : `source ${c.basis.sourceId}: “${c.basis.quote}”`}
            </p>
            <p><span className="text-zinc-500">Change:</span> {c.change}</p>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
