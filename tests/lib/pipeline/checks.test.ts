import { describe, expect, test } from "vitest";
import { linkCheck, normalizeForMatch, quoteCheck, quoteFound, sanitizeDraft } from "@/lib/pipeline/checks";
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
    expect(quoteFound("you must verify ownership ... of your authorized domains", "To publish, you must verify ownership of all of your authorized domains.")).toBe(true);
    expect(quoteFound("of your authorized domains ... you must verify ownership", "you must verify ownership of your authorized domains")).toBe(false);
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

describe("linkCheck safety", () => {
  test("private targets are reported as not ok and never requested", async () => {
    let called = false;
    const f = (async () => {
      called = true;
      return new Response("", { status: 200 });
    }) as unknown as typeof fetch;
    const r = await linkCheck(["http://127.0.0.1/admin"], { fetch: f, lookup: async () => [{ address: "93.184.216.34", family: 4 }] });
    expect(r["http://127.0.0.1/admin"].ok).toBe(false);
    expect(called).toBe(false);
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
    const r = await linkCheck(["https://a.test/ok", "https://a.test/gone", "https://a.test/nohead", "https://a.test/slow"], { fetch: f, lookup: async () => [{ address: "93.184.216.34", family: 4 }] });
    expect(r["https://a.test/ok"].ok).toBe(true);
    expect(r["https://a.test/gone"]).toMatchObject({ ok: false, status: 404 });
    expect(r["https://a.test/nohead"].ok).toBe(true);
    expect(r["https://a.test/slow"].ok).toBe(false);
  });
});

describe("evidence integrity (review fixes)", () => {
  test("a quote shorter than 5 words never passes", () => {
    expect(quoteFound("must", "Apps must complete an assessment.")).toBe(false);
    expect(quoteFound("must complete an", "Apps must complete an assessment.")).toBe(false);
  });

  test("elisions can't bridge contradicting text", () => {
    const text = "Apps that are not public do not need it. Verification is required for public apps.";
    expect(quoteFound("apps ... not ... required", text)).toBe(false);
  });

  test("elided gaps are capped", () => {
    const text = "you must verify ownership " + "x ".repeat(400) + "of your authorized domains";
    expect(quoteFound("you must verify ownership ... of your authorized domains", text)).toBe(false);
  });

  test("tested evidence written by the model is stripped", () => {
    const d = structuredClone(baseDraft);
    d.baseSteps[0].why.evidence = [{ kind: "tested", what: "w", observed: "o", at: "2026-12-06", performedBy: "agent" }];
    const out = sanitizeDraft(d, { domain: "google.com" }, sources);
    expect(out.baseSteps[0].why.evidence).toEqual([]);
  });

  test("a step that loses its evidence is listed in what we couldn't establish", () => {
    const d = structuredClone(baseDraft);
    d.baseSteps[0].why.evidence = [{ kind: "source", sourceId: "S1", quote: "this sentence is not on the page at all" }];
    const { draft: out } = quoteCheck(d, sources);
    expect(out.unknowns.some((u) => u.question === d.baseSteps[0].why.text)).toBe(true);
  });

  test("a requirement with a failed condition and no supported steps is removed", () => {
    const d = structuredClone(baseDraft);
    const req = d.requirements.find((r) => r.id === "restricted-assessment")!;
    req.condition!.evidence = [{ kind: "source", sourceId: "S2", quote: "assessments are optional for every single app" }];
    req.steps.forEach((s) => (s.why.evidence = [{ kind: "source", sourceId: "S2", quote: "no such words appear in this source" }]));
    const { draft: out } = quoteCheck(d, sources);
    expect(out.requirements.some((r) => r.id === "restricted-assessment")).toBe(false);
  });

  test("step links outside the provider and fetched sources are dropped", () => {
    const d = structuredClone(baseDraft);
    d.baseSteps[0].url = "https://evil.example/phish";
    d.baseSteps[1].url = "https://console.cloud.google.com/auth/branding";
    const out = sanitizeDraft(d, { domain: "google.com" }, sources);
    expect(out.baseSteps[0].url).toBeUndefined();
    expect(out.baseSteps[1].url).toBe("https://console.cloud.google.com/auth/branding");
  });
});
