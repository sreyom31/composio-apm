import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { readLimitedText, safeFetch, type Lookup } from "./safe-fetch";

export const THIN_CHARS = 500;
const MAX_TEXT = 200_000;
const USER_AGENT = "OAuthReadinessBot/1.0 (+research for OAuth setup guides)";

export type FetchedPage = { url: string; title: string; text: string; thin: boolean; status: number };

const squash = (s: string) => s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

/** Readable text from HTML: Readability first, then the body text. */
export function extractText(html: string, _url: string): { title: string; text: string } {
  const { document } = parseHTML(html);
  const title = document.querySelector("title")?.textContent?.trim() ?? "";
  try {
    const article = new Readability(document as unknown as Document, { charThreshold: 200 }).parse();
    if (article?.textContent && article.textContent.trim().length > 0) {
      return { title: article.title || title, text: squash(article.textContent) };
    }
  } catch {
    // fall through to body text
  }
  const fresh = parseHTML(html).document;
  fresh.querySelectorAll("script,style,noscript,nav,footer").forEach((n) => n.remove());
  return { title, text: squash(fresh.body?.textContent ?? "") };
}

/** Download a page and extract its text. Never throws; thin pages can't be cited. */
const TEXT_TYPES = ["text/html", "application/xhtml+xml", "text/plain", "text/markdown"];

export async function fetchPage(url: string, deps: { fetch: typeof fetch; lookup?: Lookup }): Promise<FetchedPage> {
  try {
    const res = await safeFetch(
      url,
      { headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,text/plain" }, signal: AbortSignal.timeout(10_000) },
      deps,
    );
    if (!res.ok) return { url, title: "", text: "", thin: true, status: res.status };
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!TEXT_TYPES.some((t) => type.includes(t))) {
      await res.body?.cancel().catch(() => undefined);
      return { url, title: "", text: "", thin: true, status: res.status };
    }
    const body = await readLimitedText(res);
    const { title, text } = type.includes("html") ? extractText(body, url) : { title: "", text: squash(body) };
    const capped = text.slice(0, MAX_TEXT);
    return { url, title, text: capped, thin: capped.length < THIN_CHARS, status: res.status };
  } catch {
    return { url, title: "", text: "", thin: true, status: 0 };
  }
}
