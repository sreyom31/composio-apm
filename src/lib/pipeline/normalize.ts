export type NormalizedInput = { kind: "url" | "name"; query: string; domain?: string; slug: string };

const SECOND_LEVEL = new Set(["co", "com", "ac", "gov", "org", "net"]);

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
    return { kind: "url", query, domain, slug: slugify(domain.split(".")[0]) };
  }
  return { kind: "name", query: trimmed.replace(/\s+/g, " "), slug: slugify(trimmed) };
}
