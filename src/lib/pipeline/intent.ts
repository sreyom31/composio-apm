import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import type { ReportVersion } from "@/lib/report/schema";

const AnswerSchema = z.object({
  covered: z.boolean(),
  choices: z.array(z.object({ option: z.string(), choice: z.string() })),
});

export type IntentMapping = { choices: Record<string, string> } | { notCovered: true };

/** Map a new goal onto the report's existing options with one small model call (spec 7.7). */
export async function mapIntent(report: ReportVersion, intent: string, deps: { model: LanguageModel }): Promise<IntentMapping> {
  const options = report.options
    .map((o) => `- ${o.id} (${o.label}): ${o.choices.map((c) => `${c.id} = ${c.label}${c.scopes?.length ? ` [${c.scopes.join(", ")}]` : ""}`).join("; ")}`)
    .join("\n");
  const prompt = `A developer's AI agent needs to: "${intent}".
Provider: ${report.app.name}. These are the only options in our research:
${options || "(no options: one path for everyone)"}
Pick one choice id per option that matches the goal for a public launch. If the goal needs something none of the choices cover, answer covered=false.`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await generateText({ model: deps.model, prompt, output: Output.object({ schema: AnswerSchema }), abortSignal: AbortSignal.timeout(20_000) });
      const a = AnswerSchema.parse(result.output);
      if (!a.covered) return { notCovered: true };
      const valid = a.choices.every((c) => report.options.find((o) => o.id === c.option)?.choices.some((ch) => ch.id === c.choice));
      if (valid && a.choices.length) return { choices: Object.fromEntries(a.choices.map((c) => [c.option, c.choice])) };
    } catch {
      // retry once
    }
  }
  return { notCovered: true };
}
