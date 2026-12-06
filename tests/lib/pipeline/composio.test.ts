import { describe, expect, test } from "vitest";
import { checkComposio } from "@/lib/pipeline/composio";
import type { ResolvedApp } from "@/lib/pipeline/resolve";
import gmail from "../../fixtures/composio-gmail.json";

const app: ResolvedApp = { name: "Gmail", slug: "gmail", domain: "google.com", confidence: "high" };
const respond = (status: number, body: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

describe("checkComposio", () => {
  test("managed when an OAuth scheme is Composio-managed", async () => {
    const r = await checkComposio(app, { fetch: respond(200, gmail), apiKey: "k" });
    expect(r.managed).toBe("yes");
    expect(r.toolkitSlug).toBe("gmail");
    expect(r.managedScopes).toContain("https://www.googleapis.com/auth/gmail.send");
    expect(r.categories).toEqual(["Email"]);
  });

  test("not managed when no scheme is managed", async () => {
    const r = await checkComposio(app, { fetch: respond(200, { ...gmail, composio_managed_auth_schemes: [], composio_managed_auth: [] }), apiKey: "k" });
    expect(r.managed).toBe("no");
  });

  test("unknown only when the API can't be asked: an error or a network failure, never a throw", async () => {
    const down = await checkComposio(app, { fetch: respond(500, { error: { message: "down" } }), apiKey: "k" });
    expect(down.managed).toBe("unknown");
    expect(down.note).toContain("managed-auth directory");
    const boom = (async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    expect((await checkComposio(app, { fetch: boom, apiKey: "k" })).managed).toBe("unknown");
  });

  /** A fake of Composio's API: toolkits by slug, plus the catalogue search. */
  const catalogue = (toolkits: Record<string, unknown>, searchItems: { slug: string; name: string }[] | null): { fetch: typeof fetch; calls: string[] } => {
    const calls: string[] = [];
    const f = (async (url: string) => {
      calls.push(url);
      const u = new URL(url);
      const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
      if (u.searchParams.has("search")) return searchItems ? json(200, { items: searchItems }) : json(500, {});
      const slug = u.pathname.split("/").pop()!;
      return toolkits[slug] ? json(200, toolkits[slug]) : json(404, { error: { message: `Toolkit ${slug} not found` } });
    }) as unknown as typeof fetch;
    return { fetch: f, calls };
  };
  const apple: ResolvedApp = { name: "Apple", slug: "apple", domain: "apple.com", confidence: "high" };

  test("an app Composio has no toolkit for is a 'no', not a 'couldn't confirm'", async () => {
    // What the real API returned for Apple: 404 for the slug, and a search with no toolkit of that name.
    const api = catalogue({}, [
      { slug: "supabase", name: "Supabase" },
      { slug: "google_maps", name: "Google Maps" },
    ]);
    const r = await checkComposio(apple, { fetch: api.fetch, apiKey: "k" });
    expect(r).toEqual({ managed: "no" });
    expect(api.calls.some((c) => c.includes("search=Apple"))).toBe(true);
  });

  test("a near-miss in the catalogue isn't taken for the app", async () => {
    const api = catalogue({ pineapple: { ...gmail, slug: "pineapple" } }, [{ slug: "pineapple", name: "Pineapple" }]);
    expect(await checkComposio(apple, { fetch: api.fetch, apiKey: "k" })).toEqual({ managed: "no" });
  });

  test("a toolkit filed under a slug we didn't guess is found by name", async () => {
    const teams: ResolvedApp = { name: "Microsoft Teams", slug: "teams", domain: "microsoft.com", confidence: "high" };
    const api = catalogue({ microsoft_teams: { ...gmail, slug: "microsoft_teams" } }, [{ slug: "microsoft_teams", name: "Microsoft Teams" }]);
    const r = await checkComposio(teams, { fetch: api.fetch, apiKey: "k" });
    expect(r.managed).toBe("yes");
    expect(r.toolkitSlug).toBe("microsoft_teams");
  });

  test("if the catalogue search fails, the answer stays unknown", async () => {
    const api = catalogue({}, null);
    expect((await checkComposio(apple, { fetch: api.fetch, apiKey: "k" })).managed).toBe("unknown");
  });

  test("lists every way Composio can connect the app, managed or not", async () => {
    const body = { ...gmail, slug: "openai", composio_managed_auth_schemes: [], composio_managed_auth: [], auth_config_details: [{ mode: "API_KEY", name: "openai_api_key" }] };
    const r = await checkComposio(app, { fetch: respond(200, body), apiKey: "k" });
    expect(r.managed).toBe("no");
    expect(r.authSchemes).toEqual(["API_KEY"]);
    const both = { ...body, auth_config_details: [{ mode: "OAUTH2" }, { mode: "API_KEY" }, { mode: "API_KEY" }] };
    expect((await checkComposio(app, { fetch: respond(200, both), apiKey: "k" })).authSchemes).toEqual(["OAUTH2", "API_KEY"]);
  });

  test("unknown without an API key", async () => {
    expect((await checkComposio(app, { fetch: respond(200, gmail) })).managed).toBe("unknown");
  });
});
