import { describe, expect, test } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { writeGuide, WriteGuideError, WRITE_ATTEMPT_TIMEOUT_MS } from "@/lib/pipeline/write-guide";
import { STAGE_TIMEOUTS_MS } from "@/lib/pipeline/run";
import { SourceRegistry } from "@/lib/pipeline/registry";
import { ReportDraftSchema, ReportVersionSchema } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import { scriptedModel, text } from "../../helpers/mock-model";

const google = ReportVersionSchema.parse(googleJson);
const { id: _i, createdAt: _c, complete: _p, seeded: _s, sources, corrections: _x, ...draft } = google;
const research = { notes: "n", findings: [], registry: new SourceRegistry(sources), searches: 1, fetches: 3, timedOut: false };
const input = { app: { name: "Gmail", slug: "gmail", domain: "google.com", confidence: "high" as const }, composio: { managed: "yes" as const }, research };

describe("writeGuide", () => {
  test("returns a schema-valid draft", async () => {
    const { model } = scriptedModel([[text(JSON.stringify(draft))]]);
    const out = await writeGuide(input, { model });
    expect(() => ReportDraftSchema.parse(out)).not.toThrow();
    expect(out.app.slug).toBe("gmail");
  });

  test("retries once when the output doesn't match the schema", async () => {
    const { model, calls } = scriptedModel([[text("{\"nope\":true}")], [text(JSON.stringify(draft))]]);
    const out = await writeGuide(input, { model });
    expect(calls()).toBe(2);
    expect(out.requirements.length).toBe(3);
  });

  test("throws WriteGuideError after two failures", async () => {
    const { model, calls } = scriptedModel([[text("not json")]]);
    await expect(writeGuide(input, { model })).rejects.toBeInstanceOf(WriteGuideError);
    expect(calls()).toBe(2);
  });

  test("the retry tells the model which fields didn't match, not just that something didn't", async () => {
    const bad = { ...draft, status: { ...draft.status, launch: "maybe-later" } };
    const prompts: string[] = [];
    const { model } = scriptedModel([[text(JSON.stringify(bad))], [text(JSON.stringify(draft))]]);
    const spy = model.doGenerate.bind(model);
    model.doGenerate = async (opts) => {
      prompts.push(JSON.stringify(opts.prompt));
      return spy(opts);
    };
    await writeGuide(input, { model });
    expect(prompts).toHaveLength(2);
    // One line per wrong field, "- path: what was wrong", only in the retry.
    expect(prompts[1]).toMatch(/- status\.launch: /);
    expect(prompts[0]).not.toMatch(/- status\.launch: /);
  });

  test("a guide that still can't be written says which fields were wrong", async () => {
    const bad = { ...draft, status: { ...draft.status, launch: "maybe-later" } };
    const { model } = scriptedModel([[text(JSON.stringify(bad))]]);
    await expect(writeGuide(input, { model })).rejects.toThrow(/status\.launch/);
  });

  test("an answer that isn't valid JSON (for example, cut off) says so", async () => {
    const { model } = scriptedModel([[text(JSON.stringify(draft).slice(0, 500))]]);
    await expect(writeGuide(input, { model })).rejects.toThrow(/not valid JSON/);
  });

  test("does not retry when the call times out (a retry would only time out again)", async () => {
    let n = 0;
    const model = new MockLanguageModelV4({
      doGenerate: async ({ abortSignal }) => {
        n++;
        return new Promise((_, reject) => abortSignal?.addEventListener("abort", () => reject(abortSignal.reason)));
      },
    });
    await expect(writeGuide(input, { model, timeoutMs: 20 })).rejects.toBeInstanceOf(WriteGuideError);
    expect(n).toBe(1);
  });

  test("gives one attempt enough time for a full guide (measured: about 85 s)", () => {
    expect(WRITE_ATTEMPT_TIMEOUT_MS).toBeGreaterThanOrEqual(150_000);
    expect(STAGE_TIMEOUTS_MS.write).toBeGreaterThan(WRITE_ATTEMPT_TIMEOUT_MS);
  });
});
