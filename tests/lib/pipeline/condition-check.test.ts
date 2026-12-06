import { describe, expect, test } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { conditionCheck, excerptAround } from "@/lib/pipeline/condition-check";
import { ReportVersionSchema, type ReportDraft } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import { scriptedModel, text } from "../../helpers/mock-model";

const google = ReportVersionSchema.parse(googleJson);
const { id: _i, createdAt: _c, complete: _p, seeded: _s, sources, corrections: _x, ...rest } = google;
const draft: ReportDraft = rest;
const verdict = (v: object) => [text(JSON.stringify(v))];

describe("conditionCheck", () => {
  test("checks only launch-critical claims that cite a source", async () => {
    const { model, calls } = scriptedModel([verdict({ verdict: "supported", correctedConditions: null })]);
    const { verdicts } = await conditionCheck(draft, sources, { model });
    expect(calls()).toBe(6);
    expect(verdicts).toHaveLength(6);
  });

  test("applies corrected conditions", async () => {
    const { model } = scriptedModel([verdict({ verdict: "conditions-wrong", correctedConditions: "only for public apps" })]);
    const { draft: out } = await conditionCheck(draft, sources, { model });
    expect(out.requirements.find((r) => r.id === "restricted-assessment")!.condition!.conditions).toBe("only for public apps");
  });

  test("moves unsupported claims to what we couldn't establish", async () => {
    const { model } = scriptedModel([verdict({ verdict: "unsupported", correctedConditions: null })]);
    const { draft: out } = await conditionCheck(draft, sources, { model });
    expect(out.requirements.find((r) => r.id === "restricted-assessment")!.condition).toBeUndefined();
    expect(out.unknowns.length).toBeGreaterThan(draft.unknowns.length);
  });

  test("an unsupported step reason loses its evidence but isn't listed as an open question", async () => {
    const { model } = scriptedModel([verdict({ verdict: "unsupported", correctedConditions: null })]);
    const { draft: out } = await conditionCheck(draft, sources, { model });
    const stepTexts = [...draft.baseSteps, ...draft.requirements.flatMap((r) => r.steps)].map((s) => s.why.text);
    const checkedStep = [...out.baseSteps, ...out.requirements.flatMap((r) => r.steps)].find(
      (s, i) => [...draft.baseSteps, ...draft.requirements.flatMap((r) => r.steps)][i].why.launchCritical,
    );
    expect(checkedStep?.why.evidence).toEqual([]);
    const added = out.unknowns.slice(draft.unknowns.length).map((u) => u.question);
    expect(added.some((q) => stepTexts.includes(q))).toBe(false);
  });

  test("tells the checker whether it is reading a step's advice or a requirement", async () => {
    const prompts: string[] = [];
    const model = new MockLanguageModelV4({
      doGenerate: async ({ prompt }) => {
        prompts.push(JSON.stringify(prompt));
        return {
          content: [{ type: "text", text: JSON.stringify({ verdict: "supported", correctedConditions: null }) }],
          finishReason: { unified: "stop", raw: undefined },
          usage: { inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 1, text: 1, reasoning: undefined } },
          warnings: [],
        };
      },
    });
    await conditionCheck(draft, sources, { model });
    expect(prompts.some((p) => p.includes("KIND: step"))).toBe(true);
    expect(prompts.some((p) => p.includes("KIND: requirement"))).toBe(true);
  });

  test("a failed check keeps the claim", async () => {
    const { model } = scriptedModel([[text("garbage")]]);
    const { draft: out } = await conditionCheck(draft, sources, { model });
    expect(out.requirements.find((r) => r.id === "restricted-assessment")!.condition).toBeDefined();
  });
});

describe("excerptAround", () => {
  test("finds a quote that only matches after normalisation", () => {
    const text = "x".repeat(5000) + " Apps that request \u201crestricted\u201d\u00a0scopes must complete an assessment. " + "y".repeat(5000);
    const ex = excerptAround(text, 'apps that request "restricted" scopes must complete');
    expect(ex).toContain("restricted");
    expect(ex.startsWith("xxxx")).toBe(true);
    expect(ex.length).toBeLessThan(4000);
  });
});
