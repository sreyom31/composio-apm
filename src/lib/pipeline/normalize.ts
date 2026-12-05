export type NormalizedInput = { kind: "url" | "name"; query: string; domain?: string; slug: string };

const SECOND_LEVEL = new Set(["co", "com", "ac", "gov", "org", "net"]);
/** TLDs where the brand label alone is a safe key; others keep their TLD so look-alikes don't collide. */
const COMMON_TLDS = new Set(["com", "io", "dev", "app", "co", "net", "org", "ai", "so", "us", "me", "to", "ly", "cloud", "tech"]);

/** Cache key for a domain: "xero" for xero.com, "xero-xyz" for xero.xyz. */
export function slugForDomain(domain: string): string {
  const labels = domain.split(".");
  const tld = labels[labels.length - 1];
  const twoLevel = labels.length === 3;
  return slugify(twoLevel || COMMON_TLDS.has(tld) ? labels[0] : `${labels[0]}-${tld}`);
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Registrable domain: last two labels, or three for suffixes like co.uk. */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  if (labels.length <= 2) return labels.join(".");
  const tld = labels[labels.length - 1];
  const sld = labels[labels.length - 2];
  const take = tld.length === 2 && SECOND_LEVEL.has(sld) ? 3 : 2;
  return labels.slice(-take).join(".");
}

function looksLikeUrl(s: string): boolean {
  return /^https?:\/\//i.test(s) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(s);
}

/** Clean a pasted app name or URL into something the pipeline can resolve. */
export function normalizeInput(raw: string): NormalizedInput {
  const trimmed = raw.trim();
  if (looksLikeUrl(trimmed)) {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const domain = registrableDomain(url.hostname);
    const query = `${url.protocol}//${url.hostname}${url.pathname === "/" ? "" : url.pathname}`;
    return { kind: "url", query, domain, slug: slugForDomain(domain) };
  }
  return { kind: "name", query: trimmed.replace(/\s+/g, " "), slug: slugify(trimmed) };
}
