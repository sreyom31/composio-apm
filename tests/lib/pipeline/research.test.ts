import { describe, expect, test } from "vitest";
import { isOfficialUrl, runResearch } from "@/lib/pipeline/research";
import type { FetchedPage } from "@/lib/pipeline/fetch-page";
import { call, scriptedModel, text } from "../../helpers/mock-model";

const app = { name: "Xero", slug: "xero", domain: "xero.com", confidence: "high" as const };
const composio = { managed: "no" as const };
const page = (url: string): FetchedPage => ({ url, title: "Doc", text: "y".repeat(800), thin: false, status: 200 });

describe("runResearch", () => {
  test("fetch tool adds pages to the registry and emits source events", async () => {
    const events: { type: string; message: string }[] = [];
    const { model } = scriptedModel([[call("fetchPage", { url: "https://developer.xero.com/a", kind: "official" })], [text("Notes [S1]")]]);
    const r = await runResearch({ app, composio }, { model, fetchPage: async (u) => page(u), onEvent: (e) => events.push(e) });
    expect(r.registry.size).toBe(1);
    expect(r.fetches).toBe(1);
    expect(r.notes).toContain("[S1]");
    expect(events.some((e) => e.type === "source")).toBe(true);
  });

  test("fetch budget is enforced", async () => {
    const events: { type: string; message: string }[] = [];
    const many = Array.from({ length: 30 }, (_, i) => call("fetchPage", { url: `https://x.test/${i}`, kind: "official" }, `c${i}`));
    const { model } = scriptedModel([many, [text("done")]]);
    const r = await runResearch(
      { app, composio },
      { model, fetchPage: async (u) => page(u), onEvent: (e) => events.push(e), budget: { searches: 10, fetches: 25, ms: 10_000 } },
    );
    expect(r.fetches).toBe(25);
    expect(r.registry.size).toBe(25);
    // Reaching the limit is the normal end of reading: reported once, as progress, not as a warning.
    const limit = events.filter((e) => /Read 25 pages, the most one investigation reads/.test(e.message));
    expect(limit).toHaveLength(1);
    expect(limit[0].type).toBe("stage");
    expect(events.some((e) => e.type === "warning")).toBe(false);
  });

  test("pages that come back empty don't use up the reading budget", async () => {
    const events: { type: string; message: string }[] = [];
    // Ten empty pages first, then thirty good ones: all 25 of the budget should still be read.
    const calls = Array.from({ length: 40 }, (_, i) => call("fetchPage", { url: `https://x.test/${i < 10 ? "empty" : "ok"}/${i}`, kind: "official" }, `c${i}`));
    const { model } = scriptedModel([calls, [text("done")]]);
    const r = await runResearch(
      { app, composio },
      {
        model,
        fetchPage: async (u) => (u.includes("/empty/") ? { ...page(u), text: "", thin: true } : page(u)),
        onEvent: (e) => events.push(e),
        budget: { searches: 10, fetches: 25, ms: 10_000 },
      },
    );
    expect(r.registry.size).toBe(25);
    expect(r.fetches).toBe(25);
    expect(events.filter((e) => e.message.startsWith("Page had no readable text")).length).toBe(10);
  });

  test("a site that keeps returning empty pages can't hold the run: attempts are capped", async () => {
    const events: { type: string; message: string }[] = [];
    const calls = Array.from({ length: 60 }, (_, i) => call("fetchPage", { url: `https://x.test/empty/${i}`, kind: "official" }, `c${i}`));
    const { model } = scriptedModel([calls, [text("done")]]);
    let asked = 0;
    const r = await runResearch(
      { app, composio },
      {
        model,
        fetchPage: async (u) => {
          asked++;
          return { ...page(u), text: "", thin: true };
        },
        onEvent: (e) => events.push(e),
        budget: { searches: 10, fetches: 25, ms: 10_000 },
      },
    );
    expect(asked).toBe(40);
    expect(r.fetches).toBe(0);
    expect(events.some((e) => /too many others came back empty/.test(e.message))).toBe(true);
  });

  test("time budget returns what it has without throwing", async () => {
    const { model } = scriptedModel([[call("fetchPage", { url: "https://x.test/slow", kind: "official" })], [text("late")]]);
    const r = await runResearch(
      { app, composio },
      {
        model,
        fetchPage: (u) => new Promise((res) => setTimeout(() => res(page(u)), 300)),
        onEvent: () => {},
        budget: { searches: 10, fetches: 25, ms: 50 },
      },
    );
    expect(r.timedOut).toBe(true);
  });

  test("thin pages are not added and the model is told why", async () => {
    let toolOutput = "";
    const { model } = scriptedModel([[call("fetchPage", { url: "https://x.test/js", kind: "official" })], [text("ok")]]);
    const r = await runResearch(
      { app, composio },
      {
        model,
        fetchPage: async (u) => ({ ...page(u), text: "", thin: true }),
        onEvent: (e) => {
          if (e.type === "warning") toolOutput = e.message;
        },
      },
    );
    expect(r.registry.size).toBe(0);
    expect(toolOutput).toMatch(/no readable text/i);
  });

  test("pages off the provider's domain are never labelled official", async () => {
    const { model } = scriptedModel([
      [call("fetchPage", { url: "https://developer.xero.com/a", kind: "official" }, "a"), call("fetchPage", { url: "https://someblog.example/xero", kind: "official" }, "b")],
      [text("ok")],
    ]);
    const r = await runResearch({ app, composio }, { model, fetchPage: async (u) => page(u), onEvent: () => {} });
    const kinds = Object.fromEntries(r.registry.all().map((s) => [s.url, s.kind]));
    expect(kinds["https://developer.xero.com/a"]).toBe("official");
    expect(kinds["https://someblog.example/xero"]).toBe("community");
  });

  test("a page read through a reader mirror is recorded under its original URL and judged by it", async () => {
    const fetched: string[] = [];
    const { model } = scriptedModel([[call("fetchPage", { url: "https://r.jina.ai/https://developer.xero.com/guide", kind: "official" })], [text("ok")]]);
    const r = await runResearch({ app, composio }, { model, fetchPage: async (u) => (fetched.push(u), page(u)), onEvent: () => {} });
    expect(fetched).toEqual(["https://r.jina.ai/https://developer.xero.com/guide"]);
    expect(r.registry.all().map((s) => [s.url, s.kind])).toEqual([["https://developer.xero.com/guide", "official"]]);
  });

  test("reportFinding emits findings and conflicts", async () => {
    const events: { type: string; message: string }[] = [];
    const { model } = scriptedModel([
      [call("reportFinding", { message: "Self-serve app registration", sourceIds: [] }), call("reportFinding", { message: "Docs and forum disagree on review time", sourceIds: [], conflict: true })],
      [text("done")],
    ]);
    await runResearch({ app, composio }, { model, fetchPage: async (u) => page(u), onEvent: (e) => events.push(e) });
    expect(events.filter((e) => e.type === "finding")).toHaveLength(1);
    expect(events.filter((e) => e.type === "warning")).toHaveLength(1);
  });
});

describe("isOfficialUrl", () => {
  const linkedin = { name: "LinkedIn Ads", slug: "linkedin-ads", domain: "linkedin.com", confidence: "high" as const };
  test("provider docs hosted under the provider's name on a shared docs site count as official", () => {
    expect(isOfficialUrl("https://learn.microsoft.com/en-us/linkedin/marketing/integrations/marketing-tiers", linkedin)).toBe(true);
  });
  test("other pages on that shared site do not", () => {
    expect(isOfficialUrl("https://learn.microsoft.com/en-us/azure/active-directory/develop/", linkedin)).toBe(false);
  });
  const pipedrive = { name: "Pipedrive", slug: "pipedrive", domain: "pipedrive.com", confidence: "high" as const };
  test("provider docs on a docs platform under the provider's subdomain count as official", () => {
    expect(isOfficialUrl("https://pipedrive.readme.io/docs/marketplace-oauth-authorization", pipedrive)).toBe(true);
  });
  test("another company's subdomain on that docs platform does not", () => {
    expect(isOfficialUrl("https://hubspot.readme.io/docs/oauth", pipedrive)).toBe(false);
  });
});
