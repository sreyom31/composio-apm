import { describe, expect, test } from "vitest";
import { normalizeInput } from "@/lib/pipeline/normalize";

describe("normalizeInput", () => {
  test("developer docs URL with tracking resolves to the provider", () => {
    expect(normalizeInput("https://developer.xero.com/documentation/oauth2/overview?utm_source=x")).toEqual({
      kind: "url",
      query: "https://developer.xero.com/documentation/oauth2/overview",
      domain: "xero.com",
      slug: "xero",
    });
  });

  test("www is dropped", () => {
    expect(normalizeInput("https://www.slack.com").slug).toBe("slack");
  });

  test("URL without a scheme", () => {
    const n = normalizeInput("api.hubspot.com/docs");
    expect(n.kind).toBe("url");
    expect(n.domain).toBe("hubspot.com");
    expect(n.slug).toBe("hubspot");
  });

  test("two-part public suffix", () => {
    expect(normalizeInput("https://app.example.co.uk/login").domain).toBe("example.co.uk");
  });

  test("plain names are slugified", () => {
    expect(normalizeInput("  Google Calendar ")).toEqual({ kind: "name", query: "Google Calendar", slug: "google-calendar" });
  });
});
