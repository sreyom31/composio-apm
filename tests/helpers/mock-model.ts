import { MockLanguageModelV4 } from "ai/test";

type Content =
  | { type: "text"; text: string }
  | { type: "tool-call"; toolCallId: string; toolName: string; input: string };

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 10, text: 10, reasoning: undefined },
};

/** A model that returns one scripted step per call (the last step repeats). */
export function scriptedModel(steps: Content[][], onCall?: (n: number) => void) {
  let n = 0;
  const model = new MockLanguageModelV4({
    doGenerate: async () => {
      const content = steps[Math.min(n, steps.length - 1)];
      onCall?.(n);
      n++;
      const hasTool = content.some((c) => c.type === "tool-call");
      return {
        content,
        finishReason: { unified: hasTool ? "tool-calls" : "stop", raw: undefined },
        usage,
        warnings: [],
      };
    },
  });
  return { model, calls: () => n };
}

export const text = (t: string): Content => ({ type: "text", text: t });
export const call = (toolName: string, input: unknown, id = Math.random().toString(36).slice(2)): Content => ({
  type: "tool-call",
  toolCallId: id,
  toolName,
  input: JSON.stringify(input),
});
