import { describe, expect, test } from "vitest";
import { toMarkdown } from "@/lib/report/markdown";
import { FINISH_LINE } from "@/lib/report/route";
import { toPublicJson } from "@/lib/report/public";
import { computePaths } from "@/lib/report/derive";
import { ReportVersionSchema } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);
const url = "https://example.test/r/fixture-google?path=public.read-inbox";

describe("toMarkdown", () => {
  const md = toMarkdown(google, "public.read-inbox", url);
  const path = computePaths(google).find((p) => p.id === "public.read-inbox")!;

  test("one checklist item per step", () => {
    expect(md.match(/^- \[ \] /gm)?.length).toBe(path.steps.length);
  });

  test("marks every human step", () => {
    const humanSteps = path.steps.filter((s) => s.lane === "you").length;
    expect(md.match(/HUMAN REQUIRED/g)?.length).toBe(humanSteps);
  });

  test("includes finish line, sources and the report link", () => {
    expect(md).toContain(FINISH_LINE);
    for (const s of google.sources) expect(md).toContain(s.url);
    expect(md).toContain(url);
  });

  test("includes the API-key option when Composio accepts a key", () => {
    const g = { ...google, composio: { ...google.composio, managed: "no" as const, coversIntent: "no" as const, authSchemes: ["OAUTH2", "API_KEY"] } };
    expect(toMarkdown(g, "public.read-inbox", url)).toContain("Composio also accepts an API key for Google (Gmail).");
  });
});

describe("toPublicJson", () => {
  test("strips source text", () => {
    const pub = toPublicJson(google);
    for (const s of pub.sources) expect("text" in s).toBe(false);
    expect(pub.app.slug).toBe("gmail");
  });
});
