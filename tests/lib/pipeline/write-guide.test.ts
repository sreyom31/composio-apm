import { describe, expect, test } from "vitest";
import { writeGuide, WriteGuideError } from "@/lib/pipeline/write-guide";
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
});
