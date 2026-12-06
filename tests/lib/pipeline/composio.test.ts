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

  test("unknown on 404 or network failure, never throws", async () => {
    const notFound = await checkComposio(app, { fetch: respond(404, { error: { message: "nope" } }), apiKey: "k" });
    expect(notFound.managed).toBe("unknown");
    expect(notFound.note).toContain("managed-auth directory");
    const boom = (async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    expect((await checkComposio(app, { fetch: boom, apiKey: "k" })).managed).toBe("unknown");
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
