import { describe, expect, test } from "vitest";
import { linkCheck, normalizeForMatch, quoteCheck, quoteFound } from "@/lib/pipeline/checks";
import { ReportVersionSchema, type ReportDraft, type SourceRecord } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);
const { id: _i, createdAt: _c, complete: _p, seeded: _s, sources, corrections: _x, ...draft } = google;
const baseDraft: ReportDraft = draft;

const src = (text: string): SourceRecord => ({ id: "S1", url: "https://a.test", kind: "official", fetchedAt: "2026-12-06", text });

describe("normalizeForMatch / quoteFound", () => {
  test("matches across curly quotes, non-breaking spaces and line breaks", () => {
    const s = src("Apps that request “restricted” scopes\nmust complete an assessment.");
    expect(quoteFound('apps that request "restricted" scopes must', s.text)).toBe(true);
  });

  test("matches across markdown symbols", () => {
    expect(quoteFound("Brand verification takes 2-3 days", "**Brand verification** takes `2-3` days")).toBe(true);
  });

  test("matches an elided quote in order", () => {
    expect(quoteFound("you must verify ... authorized domains", "To publish, you must verify ownership of your authorized domains.")).toBe(true);
    expect(quoteFound("authorized domains ... you must verify", "you must verify ownership of your authorized domains")).toBe(false);
  });

  test("normalizes apostrophes", () => {
    expect(normalizeForMatch("Don’t")).toBe("don't");
  });
});

describe("quoteCheck", () => {
  test("keeps real quotes", () => {
    const { demoted } = quoteCheck(baseDraft, sources);
    expect(demoted).toEqual([]);
  });

  test("demotes an invented quote and moves a lost condition to unknowns", () => {
    const d = structuredClone(baseDraft);
    const req = d.requirements.find((r) => r.id === "restricted-assessment")!;
    req.condition!.evidence = [{ kind: "source", sourceId: "S2", quote: "assessments are optional for everyone" }];
    const { draft: out, demoted } = quoteCheck(d, sources);
    expect(demoted.map((x) => x.claimText)).toContain(req.condition!.text);
    expect(out.requirements.find((r) => r.id === "restricted-assessment")!.condition).toBeUndefined();
    expect(out.unknowns.some((u) => u.question.includes("Reading the inbox"))).toBe(true);
  });

  test("a claim citing an unknown source id is demoted", () => {
    const d = structuredClone(baseDraft);
    d.baseSteps[0].why.evidence = [{ kind: "source", sourceId: "S99", quote: "anything" }];
    const { draft: out, demoted } = quoteCheck(d, sources);
    expect(demoted).toHaveLength(1);
    expect(out.baseSteps[0].why.evidence).toEqual([]);
  });

  test("tested evidence is never touched", () => {
    const d = structuredClone(baseDraft);
    d.baseSteps[0].why.evidence = [{ kind: "tested", what: "w", observed: "o", at: "2026-12-06", performedBy: "human" }];
    expect(quoteCheck(d, sources).draft.baseSteps[0].why.evidence).toHaveLength(1);
  });
});

describe("linkCheck", () => {
  test("classifies responses and never throws", async () => {
    const f = (async (url: string, init?: RequestInit) => {
      if (url.endsWith("/ok")) return new Response("", { status: 200 });
      if (url.endsWith("/gone")) return new Response("", { status: 404 });
      if (url.endsWith("/nohead")) return new Response("", { status: init?.method === "HEAD" ? 405 : 200 });
      throw new Error("timeout");
    }) as unknown as typeof fetch;
    const r = await linkCheck(["https://a.test/ok", "https://a.test/gone", "https://a.test/nohead", "https://a.test/slow"], { fetch: f });
    expect(r["https://a.test/ok"].ok).toBe(true);
    expect(r["https://a.test/gone"]).toMatchObject({ ok: false, status: 404 });
    expect(r["https://a.test/nohead"].ok).toBe(true);
    expect(r["https://a.test/slow"].ok).toBe(false);
  });
});
