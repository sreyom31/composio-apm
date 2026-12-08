import { describe, expect, test } from "vitest";
import { normalizeInput } from "@/lib/pipeline/normalize";
import { resolveApp } from "@/lib/pipeline/resolve";

const search = (urls: string[]) => async () => urls.map((url) => ({ title: url, url }));
const resolve = (name: string, urls: string[]) => resolveApp(normalizeInput(name), { search: search(urls) });

describe("resolveApp, typed name", () => {
  test("a review site ranked first does not become the provider's domain (Gmail)", async () => {
    const app = await resolve("Gmail", [
      "https://www.techradar.com/how-to/gmail-oauth-apps",
      "https://developers.google.com/workspace/gmail/api/auth/scopes",
    ]);
    expect(app.domain).toBe("google.com");
    expect(app.devSite).toBe("https://developers.google.com/workspace/gmail/api/auth/scopes");
  });

  test("a result on the app's own domain wins over another company's docs (Affinity CRM)", async () => {
    const app = await resolve("Affinity CRM", [
      "https://learn.microsoft.com/en-us/connectors/affinity/",
      "https://developer.affinity.co/",
    ]);
    expect(app.domain).toBe("affinity.co");
    expect(app.devSite).toBe("https://developer.affinity.co/");
  });

  test("a docs platform is not the provider's domain (Pipedrive on readme.io)", async () => {
    const app = await resolve("Pipedrive", [
      "https://pipedrive.readme.io/docs/marketplace-oauth-authorization",
      "https://www.pipedrive.com/en/marketplace",
    ]);
    expect(app.domain).toBe("pipedrive.com");
  });

  test("the first result is kept when it is the app's own site", async () => {
    const app = await resolve("Xero", ["https://developer.xero.com/documentation/guides/oauth2/overview", "https://www.reddit.com/r/xero"]);
    expect(app.domain).toBe("xero.com");
    expect(app.confidence).toBe("high");
  });

  test("with nothing better, the first result is used and marked low confidence", async () => {
    const app = await resolve("Obscurely", ["https://blog.example.com/obscurely-review", "https://news.example.org/x"]);
    expect(app.domain).toBe("example.com");
    expect(app.confidence).toBe("low");
  });
});
