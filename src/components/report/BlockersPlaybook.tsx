import { asClause, sentence } from "@/lib/report/format";
import type { Requirement, SourceRecord } from "@/lib/report/schema";
import { EvidenceChip } from "./EvidenceChip";
import { Section } from "./ui";

/** Requirements on this path that have something to say: the rule, its cost, why reviews fail. */
export function BlockersPlaybook({ requirements, sources, unbacked = 0 }: { requirements: Requirement[]; sources: SourceRecord[]; unbacked?: number }) {
  const items = requirements.filter((q) => q.condition || q.cost || q.rejectionReasons?.length);
  return (
    <Section id="blocks" title="What could slow you down">
      {items.length === 0 ? (
        <p className="text-sm text-zinc-600">
          {unbacked > 0 ? (
            <>
              Nothing we could confirm on this path needs the provider&apos;s approval. {unbacked} {unbacked === 1 ? "statement" : "statements"} didn&apos;t hold up against{" "}
              {unbacked === 1 ? "its source" : "their sources"} and {unbacked === 1 ? "is" : "are"} listed{" "}
              <a href="#unknowns" className="text-zinc-900 underline underline-offset-4">
                below
              </a>
              ; check {unbacked === 1 ? "it" : "them"} before you rely on this.
            </>
          ) : (
            <>Nothing on this path needs the provider&apos;s approval.</>
          )}
        </p>
      ) : (
        <ul className="grid gap-3">
          {items.map((q) => (
            <li key={q.id} className="rounded-lg border border-zinc-200 bg-white p-3.5 text-sm">
              <h3 className="font-medium text-zinc-900">{q.name}</h3>
              {q.condition && (
                <p className="mt-1 text-zinc-700">
                  {sentence(q.condition.text)}
                  {q.condition.conditions && <span className="text-zinc-900"> Applies {asClause(q.condition.conditions)}.</span>}
                  <EvidenceChip claim={q.condition} sources={sources} />
                </p>
              )}
              {q.cost && (
                <p className="mt-1 text-zinc-700">
                  <span className="font-medium text-zinc-900">Cost:</span> {sentence(q.cost.text)}
                  <EvidenceChip claim={q.cost} sources={sources} />
                </p>
              )}
              {q.rejectionReasons && q.rejectionReasons.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs font-medium text-zinc-500">Common reasons reviews are rejected</p>
                  <ul className="mt-1 list-disc pl-5 text-zinc-700">
                    {q.rejectionReasons.map((c) => (
                      <li key={c.text}>
                        {sentence(c.text)}
                        <EvidenceChip claim={c} sources={sources} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
