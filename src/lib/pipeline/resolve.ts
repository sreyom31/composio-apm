import { registrableDomain, type NormalizedInput } from "./normalize";

export type ResolvedApp = { name: string; slug: string; domain: string; devSite?: string; confidence: "high" | "low" };
/** The input doesn't match a product we can find. */
export class AppNotFoundError extends Error {
  constructor() {
    super("app not found");
  }
}

export type SearchFn = (q: string) => Promise<{ title: string; url: string }[]>;

const titleCase = (s: string) => s.replace(/(^|-)([a-z])/g, (_, sep: string, c: string) => (sep ? " " : "") + c.toUpperCase());

/** Stage 1: identify the product and its canonical domain (best match, no chooser). */
export async function resolveApp(n: NormalizedInput, deps: { search: SearchFn }): Promise<ResolvedApp> {
  if (n.kind === "url" && n.domain) {
    const hasPath = new URL(n.query).pathname.length > 1;
    // A pasted docs URL is a strong hint: give research that exact page.
    return { name: titleCase(n.slug), slug: n.slug, domain: n.domain, devSite: hasPath ? n.query : undefined, confidence: "high" };
  }
  let results: { title: string; url: string }[];
  try {
    results = await deps.search(`${n.query} developer OAuth app registration`);
  } catch {
    results = [];
  }
  if (!results.length) throw new AppNotFoundError();
  const hits = results.map((r) => {
    const host = new URL(r.url).hostname.toLowerCase();
    return { url: r.url, host, domain: registrableDomain(host) };
  });
  if (!hits[0]?.domain) throw new Error("no results");
  // The first result is often a review or another company's docs (techradar.com for "Gmail",
  // microsoft.com for "Affinity CRM"), so rank the provider's own site first, then a developer or
  // docs host, and only then the first result. Docs platforms (pipedrive.readme.io) are never the domain.
  const names = new Set([n.slug.split("-")[0], n.slug.replace(/-/g, "")]);
  const candidates = hits.filter((h) => !DOCS_PLATFORMS.has(h.domain));
  const own = candidates.find((h) => names.has(h.domain.split(".")[0]));
  const devHost = candidates.find((h) => /^(developers?|docs|api)\./.test(h.host));
  const chosen = own ?? devHost ?? candidates[0] ?? hits[0];
  const isDev = (h: (typeof hits)[number]) => /developer|docs|api/i.test(h.host + new URL(h.url).pathname);
  const devHit = hits.find((h) => h.domain === chosen.domain && isDev(h)) ?? hits.find((h) => isDev(h) && (h.domain === chosen.domain || DOCS_PLATFORMS.has(h.domain)));
  return {
    name: n.query,
    slug: n.slug,
    domain: chosen.domain,
    devSite: devHit?.url,
    confidence: own ? "high" : "low",
  };
}

/** Hosts where many companies publish docs on their own subdomain (pipedrive.readme.io). */
export const DOCS_PLATFORMS = new Set(["readme.io", "gitbook.io", "readthedocs.io", "mintlify.app"]);
