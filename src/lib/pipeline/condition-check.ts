import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import type { Claim, ReportDraft, SourceRecord, Unknown } from "@/lib/report/schema";
import { normalizeForMatch } from "./checks";
import { CONDITION_CHECK_PROMPT } from "./prompts/condition-check";

export type ConditionVerdict = {
  claimText: string;
  verdict: "supported" | "conditions-wrong" | "unsupported";
  correctedConditions?: string;
};

const VerdictSchema = z.object({
  verdict: z.enum(["supported", "conditions-wrong", "unsupported"]),
  correctedConditions: z.string().nullable(),
});

/** ±1,500 characters of the (normalised) source around the quote, or its start when not found. */
export function excerptAround(text: string, quote: string): string {
  const hay = normalizeForMatch(text);
  const probe = normalizeForMatch(quote.split(/\.\.\.|…/)[0]).slice(0, 60);
  const at = probe ? hay.indexOf(probe) : -1;
  if (at < 0) return hay.slice(0, 3000);
  return hay.slice(Math.max(0, at - 1500), at + probe.length + 1500);
}

/** At most this many model checks per run (most important first: requirement conditions, then costs, then steps). */
export const MAX_CONDITION_CHECKS = 12;

/** "step": a step's reason, which mixes advice with facts. "requirement": a condition, cost or rejection reason. */
type Slot = { claim: Claim; kind: "step" | "requirement"; remove: () => void };

const KIND_TEXT: Record<Slot["kind"], string> = {
  step: "step (a step's reason: advice plus facts; judge only the facts it states)",
  requirement: "requirement (a condition, cost or rejection reason)",
};

/** Stage 5 (model part): check the conditions on launch-critical claims against their sources. */
export async function conditionCheck(
  draft: ReportDraft,
  sources: SourceRecord[],
  deps: { model: LanguageModel; concurrency?: number },
): Promise<{ draft: ReportDraft; verdicts: ConditionVerdict[] }> {
  const out = structuredClone(draft);
  const slots: Slot[] = [];
  const add = (claim: Claim | undefined, remove: () => void, kind: Slot["kind"] = "requirement") => {
    if (claim?.launchCritical && claim.evidence.some((e) => e.kind === "source")) slots.push({ claim, kind, remove });
  };
  // An unsupported step keeps its place but loses its evidence, so it reads as unverified.
  const stepSlot = (c: Claim) => add(c, () => (c.evidence = []), "step");
  out.baseSteps.forEach((s) => stepSlot(s.why));
  for (const r of out.requirements) {
    add(r.condition, () => (r.condition = undefined));
    r.steps.forEach((s) => stepSlot(s.why));
    add(r.cost, () => (r.cost = undefined));
    r.rejectionReasons?.forEach((c) => add(c, () => (r.rejectionReasons = r.rejectionReasons?.filter((x) => x !== c))));
  }

  slots.splice(MAX_CONDITION_CHECKS);
  const verdicts: ConditionVerdict[] = [];
  const unknowns: Unknown[] = [];
  let i = 0;
  const worker = async () => {
    while (i < slots.length) {
      const slot = slots[i++];
      const ev = slot.claim.evidence.find((e) => e.kind === "source");
      if (!ev || ev.kind !== "source") continue;
      const src = sources.find((s) => s.id === ev.sourceId);
      if (!src) continue;
      try {
        const result = await generateText({
          model: deps.model,
          system: CONDITION_CHECK_PROMPT,
          prompt: `KIND: ${KIND_TEXT[slot.kind]}\nSTATEMENT: ${slot.claim.text}\nSTATED CONDITIONS: ${slot.claim.conditions ?? "(none)"}\n\nSOURCE ${src.id} (${src.url}) EXCERPT:\n${excerptAround(src.text, ev.quote)}`,
          output: Output.object({ schema: VerdictSchema }),
          abortSignal: AbortSignal.timeout(30_000),
        });
        const v = VerdictSchema.parse(result.output);
        verdicts.push({ claimText: slot.claim.text, verdict: v.verdict, correctedConditions: v.correctedConditions ?? undefined });
        if (v.verdict === "conditions-wrong" && v.correctedConditions) slot.claim.conditions = v.correctedConditions;
        if (v.verdict === "unsupported") {
          // Steps are instructions, not open questions: only factual claims go to "couldn't establish".
          if (slot.kind === "requirement") unknowns.push({
            question: slot.claim.text,
            why: "The cited source doesn't support this as stated.",
            howToSettle: "Confirm it with the provider's documentation or developer support.",
          });
          slot.remove();
        }
      } catch {
        // A failed check leaves the claim as it is; the quote check already passed.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(deps.concurrency ?? 4, slots.length) }, worker));
  out.unknowns = [...out.unknowns, ...unknowns];
  return { draft: out, verdicts };
}
