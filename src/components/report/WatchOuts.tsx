import { labelOf, type Path } from "@/lib/report/derive";
import { asClause, sentence } from "@/lib/report/format";
import type { CustomerNote } from "@/lib/report/route";
import type { Claim, Requirement, SourceRecord } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { EvidenceChip } from "./EvidenceChip";
import { JumpLink } from "./JumpLink";
import { LABEL_TEXT, Section } from "./ui";

const PILL: Record<string, string> = {
  tested: "bg-violet-100 text-violet-900",
  documented: "bg-sky-100 text-sky-900",
  community: "bg-zinc-100 text-zinc-700",
  unverified: "bg-zinc-100 text-zinc-500",
};

function Row({ title, claim, tag, sources, children }: { title: string; claim?: Claim; tag?: string; sources: SourceRecord[]; children?: React.ReactNode }) {
  const label = claim ? labelOf(claim, sources) : undefined;
  const text = label ? LABEL_TEXT[label] : tag;
  const pill = text && <span className={cn("w-24 shrink-0 rounded px-1.5 py-px text-center text-[11px] font-medium", label ? PILL[label] : "bg-zinc-100 text-zinc-700")}>{text}</span>;
  if (!children) {
    return (
      <li className="flex items-baseline gap-2.5 px-4 py-2.5 text-sm">
        {pill}
        <span className="min-w-0 font-medium text-zinc-900">{title}</span>
      </li>
    );
  }
  return (
    <li>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-baseline gap-2.5 px-4 py-2.5 text-sm marker:hidden [&::-webkit-details-marker]:hidden">
          {pill}
          <span className="min-w-0 flex-1 font-medium text-zinc-900">{title}</span>
          <span aria-hidden className="shrink-0 text-zinc-400 transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="grid gap-1.5 px-4 pb-3 text-sm text-zinc-700">{children}</div>
      </details>
    </li>
  );
}

function RequirementBody({ q, sources }: { q: Requirement; sources: SourceRecord[] }) {
  return (
    <>
      {q.condition && (
        <p>
          {sentence(q.condition.text)}
          {q.condition.conditions && <span className="text-zinc-900"> Applies {asClause(q.condition.conditions)}.</span>}
          <EvidenceChip claim={q.condition} sources={sources} />
        </p>
      )}
      {q.cost && (
        <p>
          <span className="font-medium text-zinc-900">Cost:</span> {sentence(q.cost.text)}
          <EvidenceChip claim={q.cost} sources={sources} />
        </p>
      )}
      {q.rejectionReasons && q.rejectionReasons.length > 0 && (
        <div>
          <p className="text-xs font-medium text-zinc-500">Common reasons reviews are rejected</p>
          <ul className="mt-1 list-disc pl-5">
            {q.rejectionReasons.map((c, i) => (
              <li key={`${i}:${c.text}`}>
                {sentence(c.text)}
                <EvidenceChip claim={c} sources={sources} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/**
 * Everything that can bite, one line each: what the developer's users run into, then what this path
 * requires of them. The sentence and its evidence open on click.
 */
export function WatchOuts({
  notes,
  path,
  sources,
  appName,
  unbacked = 0,
  corrections = 0,
}: {
  notes: CustomerNote[];
  path: Path;
  sources: SourceRecord[];
  appName: string;
  unbacked?: number;
  corrections?: number;
}) {
  const reqs = path.requirements.filter((q) => q.condition || q.cost || q.rejectionReasons?.length);
  const empty = notes.length === 0 && reqs.length === 0 && unbacked === 0;
  return (
    <Section id="watch" title="Watch out">
      {!empty && (
        <ul data-testid="watch-outs" className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
          {notes.map((n, i) => (
            <Row key={`${i}:${n.title}`} title={n.title} claim={n.claim} tag={n.tag} sources={sources}>
              {n.detail && (
                <p>
                  {n.detail}
                  {n.claim && <EvidenceChip claim={n.claim} sources={sources} />}
                </p>
              )}
            </Row>
          ))}
          {reqs.map((q) => (
            <Row key={q.id} title={q.name} claim={q.condition ?? q.cost} tag="Requirement" sources={sources}>
              <RequirementBody q={q} sources={sources} />
            </Row>
          ))}
          {unbacked > 0 && (
            <li data-testid="estimate-caveat" className="px-4 py-2.5 text-sm text-amber-900">
              {unbacked} {unbacked === 1 ? "statement" : "statements"} couldn&apos;t be confirmed and {unbacked === 1 ? "was" : "were"} left out of the estimate.{" "}
              <JumpLink to="unknowns" className="underline underline-offset-4">
                See {unbacked === 1 ? "it" : "them"}
              </JumpLink>
            </li>
          )}
        </ul>
      )}
      {reqs.length === 0 && (
        <p data-testid="no-approval" className={cn("text-sm text-zinc-600", !empty && "mt-2 px-1")}>
          {unbacked > 0 ? `Nothing we could confirm on this path needs ${appName}'s approval.` : `Nothing on this path needs ${appName}'s approval.`}
        </p>
      )}
      {corrections > 0 && (
        <p className="mt-2 px-1 text-sm">
          <JumpLink to="corrections" className="text-zinc-900 underline underline-offset-4">
            What we tested, and where the agent was wrong ({corrections})
          </JumpLink>
        </p>
      )}
    </Section>
  );
}
