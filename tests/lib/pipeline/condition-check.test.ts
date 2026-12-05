import { describe, expect, test } from "vitest";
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
