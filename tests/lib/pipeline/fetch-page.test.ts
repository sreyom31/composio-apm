import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { extractText, fetchPage } from "@/lib/pipeline/fetch-page";
import { SourceRegistry } from "@/lib/pipeline/registry";

const page = (name: string) => fs.readFileSync(path.join(__dirname, "../../fixtures/pages", name), "utf8");
const dns = async () => [{ address: "93.184.216.34", family: 4 }];
const htmlFetch = (html: string, status = 200): typeof fetch =>
  (async () => new Response(html, { status, headers: { "content-type": "text/html" } })) as unknown as typeof fetch;

describe("extractText", () => {
  test("extracts the article text", () => {
    const { title, text } = extractText(page("article.html"), "https://example.test/verify");
    expect(title).toContain("OAuth app verification");
    expect(text).toContain("Brand verification typically takes 2-3 business days.");
  });
});

describe("fetchPage", () => {
  test("a JavaScript shell is thin", async () => {
    const p = await fetchPage("https://example.test/app", { fetch: htmlFetch(page("js-shell.html")), lookup: dns });
    expect(p.thin).toBe(true);
  });

  test("an article is not thin", async () => {
    const p = await fetchPage("https://example.test/verify", { fetch: htmlFetch(page("article.html")), lookup: dns });
    expect(p.thin).toBe(false);
    expect(p.status).toBe(200);
  });

  test("non-200 is thin and does not throw", async () => {
    const p = await fetchPage("https://example.test/missing", { fetch: htmlFetch("not found", 404), lookup: dns });
    expect(p.status).toBe(404);
    expect(p.thin).toBe(true);
  });

  test("network failure is thin and does not throw", async () => {
    const boom = (async () => {
      throw new Error("ECONNRESET");
    }) as unknown as typeof fetch;
    const p = await fetchPage("https://example.test/x", { fetch: boom, lookup: dns });
    expect(p.thin).toBe(true);
    expect(p.status).toBe(0);
  });
});

describe("fetchPage safety and limits", () => {
  const publicDns = async () => [{ address: "93.184.216.34", family: 4 }];
  test("refuses private targets without throwing", async () => {
    const p = await fetchPage("http://169.254.169.254/latest/meta-data", { fetch: htmlFetch(page("article.html")), lookup: publicDns });
    expect(p.thin).toBe(true);
    expect(p.status).toBe(0);
  });

  test("non-text content is never stored", async () => {
    const pdf = (async () => new Response("%PDF-1.7 " + "x".repeat(2000), { status: 200, headers: { "content-type": "application/pdf" } })) as unknown as typeof fetch;
    const p = await fetchPage("https://example.test/doc.pdf", { fetch: pdf, lookup: publicDns });
    expect(p.thin).toBe(true);
    expect(p.text).toBe("");
  });

  test("oversized bodies are cut off", async () => {
    const huge = (async () => new Response("<p>" + "a ".repeat(3_000_000) + "</p>", { status: 200, headers: { "content-type": "text/html" } })) as unknown as typeof fetch;
    const p = await fetchPage("https://example.test/huge", { fetch: huge, lookup: publicDns });
    expect(p.text.length).toBeLessThanOrEqual(200_000);
  });
});

describe("SourceRegistry", () => {
  const ok = { url: "https://a.test/1", title: "A", text: "x".repeat(600), thin: false, status: 200 };
  test("assigns S1, S2 and dedupes by URL", () => {
    const r = new SourceRegistry();
    expect(r.add(ok, "official")?.id).toBe("S1");
    expect(r.add({ ...ok, url: "https://a.test/2" }, "community", "2026-08-01")?.id).toBe("S2");
    expect(r.add(ok, "official")?.id).toBe("S1");
    expect(r.size).toBe(2);
    expect(r.get("S2")?.postedAt).toBe("2026-08-01");
  });

  test("rejects thin pages", () => {
    const r = new SourceRegistry();
    expect(r.add({ ...ok, thin: true }, "official")).toBeNull();
    expect(r.size).toBe(0);
  });
});
