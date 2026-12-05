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
  {
    const domains = results.map((r) => registrableDomain(new URL(r.url).hostname));
    const top = domains[0];
    if (!top) throw new Error("no results");
    const devHit = results.find((r) => /developer|docs|api/i.test(new URL(r.url).hostname + new URL(r.url).pathname));
    return {
      name: n.query,
      slug: n.slug,
      domain: top,
      devSite: devHit?.url,
      confidence: domains[1] && domains[1] !== top ? "low" : "high",
    };
  }
}
