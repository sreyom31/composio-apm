import type { Requirement, SourceRecord } from "@/lib/report/schema";
import { EvidenceChip } from "./EvidenceChip";
import { Section } from "./ui";

export function BlockersPlaybook({ requirements, sources }: { requirements: Requirement[]; sources: SourceRecord[] }) {
  return (
    <Section id="blocks" title="What blocks you">
      {requirements.length === 0 ? (
        <p className="text-sm text-zinc-600">Nothing on this path needs the provider&apos;s approval.</p>
      ) : (
        <ul className="grid gap-3">
          {requirements.map((q) => (
            <li key={q.id} className="rounded-lg border border-zinc-200 p-3 text-sm">
              <h3 className="font-medium text-zinc-900">{q.name}</h3>
              {q.condition && (
                <p className="mt-1 text-zinc-700">
                  {q.condition.text}
                  {q.condition.conditions && <span className="font-medium"> Applies {q.condition.conditions}.</span>}
                  <EvidenceChip claim={q.condition} sources={sources} />
                </p>
              )}
              {q.cost && (
                <p className="mt-1 text-zinc-700">
                  Cost: {q.cost.text}
                  <EvidenceChip claim={q.cost} sources={sources} />
                </p>
              )}
              {q.rejectionReasons && q.rejectionReasons.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs font-medium text-zinc-500">Common reasons for rejection</p>
                  <ul className="mt-1 list-disc pl-5 text-zinc-700">
                    {q.rejectionReasons.map((c) => (
                      <li key={c.text}>
                        {c.text}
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
