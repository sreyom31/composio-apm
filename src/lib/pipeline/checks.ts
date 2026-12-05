import type { Claim, LinkResult, ReportDraft, SourceRecord, Unknown } from "@/lib/report/schema";
import { registrableDomain } from "./normalize";
import { safeFetch, type Lookup } from "./safe-fetch";

const MIN_QUOTE_WORDS = 5;
const MIN_PART_WORDS = 3;
const MAX_ELISION_CHARS = 300;

/** Lower-case, straight quotes, single spaces, no markdown symbols. */
export function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[*_`#>]/g, "")
    .replace(/[\s   ]+/g, " ")
    .trim();
}

/**
 * True when the quote appears in the text. "..." or "…" may skip at most 300 characters, in order.
 * A quote needs at least 5 words, and each elided part at least 3, so fragments can't be stitched together.
 */
export function quoteFound(quote: string, text: string): boolean {
  const hay = normalizeForMatch(text);
  const parts = normalizeForMatch(quote)
    .split(/\s*(?:\.\.\.|…)\s*/)
    .filter(Boolean);
  const words = (p: string) => p.split(" ").filter(Boolean).length;
  if (!parts.length || parts.reduce((n, p) => n + words(p), 0) < MIN_QUOTE_WORDS) return false;
  if (parts.length > 1 && parts.some((p) => words(p) < MIN_PART_WORDS)) return false;
  const search = (i: number, from: number, limit: number): boolean => {
    if (i === parts.length) return true;
    let at = hay.indexOf(parts[i], from);
    while (at >= 0 && at <= limit) {
      if (search(i + 1, at + parts[i].length, at + parts[i].length + MAX_ELISION_CHARS)) return true;
      at = hay.indexOf(parts[i], at + 1);
    }
    return false;
  };
  return search(0, 0, Number.POSITIVE_INFINITY);
}

/** Every claim in a draft, for passes that touch them all. */
function eachClaim(d: ReportDraft, fn: (c: Claim) => void) {
  d.baseSteps.forEach((s) => fn(s.why));
  for (const r of d.requirements) {
    r.steps.forEach((s) => fn(s.why));
    if (r.condition) fn(r.condition);
    if (r.cost) fn(r.cost);
    r.rejectionReasons?.forEach(fn);
  }
}

/**
 * Code rules the model can't override: models never produce "tested" evidence, and step links
 * must point at the provider's domain or a page the agent actually fetched.
 */
export function sanitizeDraft(draft: ReportDraft, app: { domain: string }, sources: SourceRecord[]): ReportDraft {
  const out = structuredClone(draft);
  eachClaim(out, (c) => (c.evidence = c.evidence.filter((e) => e.kind !== "tested")));
  const allowed = new Set([registrableDomain(app.domain), ...sources.map((s) => hostDomain(s.url))].filter(Boolean));
  for (const s of [...out.baseSteps, ...out.requirements.flatMap((r) => r.steps)]) {
    if (s.url && !allowed.has(hostDomain(s.url))) s.url = undefined;
  }
  return out;
}

function hostDomain(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? registrableDomain(u.hostname) : "";
  } catch {
    return "";
  }
}

export type Demotion = { claimText: string; reason: string };

/**
 * Code half of "check the guide" (spec 7.5): drop source evidence whose quote isn't in the cited
 * source. Requirement conditions, costs and rejection reasons left without evidence are removed
 * and listed under "What we couldn't establish"; step reasons stay but read as unverified.
 */
export function quoteCheck(draft: ReportDraft, sources: SourceRecord[]): { draft: ReportDraft; demoted: Demotion[] } {
  const out = structuredClone(draft);
  const demoted: Demotion[] = [];
  const unknowns: Unknown[] = [];

  /** Returns true when the claim lost all its evidence. */
  const check = (c: Claim): boolean => {
    const before = c.evidence.length;
    let reason = "";
    c.evidence = c.evidence.filter((e) => {
      if (e.kind === "tested") return true;
      const s = sources.find((x) => x.id === e.sourceId);
      if (!s) {
        reason = `cites ${e.sourceId}, which the agent never fetched`;
        return false;
      }
      if (!quoteFound(e.quote, s.text)) {
        reason = `the quoted text isn't in ${e.sourceId}`;
        return false;
      }
      return true;
    });
    if (c.evidence.length < before) demoted.push({ claimText: c.text, reason });
    return before > 0 && c.evidence.length === 0;
  };
  const toUnknown = (c: Claim) =>
    unknowns.push({
      question: c.text,
      why: "Our check couldn't find this in the source the agent cited.",
      howToSettle: "Confirm it in the provider's documentation or ask their developer support.",
    });

  const checkStep = (c: Claim) => {
    if (check(c)) toUnknown(c);
  };
  for (const s of out.baseSteps) checkStep(s.why);
  const dropped = new Set<string>();
  for (const r of out.requirements) {
    for (const s of r.steps) checkStep(s.why);
    if (r.condition && check(r.condition)) {
      toUnknown(r.condition);
      r.condition = undefined;
      // Nothing left supports this requirement: don't let it drive blockers or waiting time.
      if (r.steps.every((s) => s.why.evidence.length === 0)) dropped.add(r.id);
    }
    if (r.cost && check(r.cost)) {
      toUnknown(r.cost);
      r.cost = undefined;
    }
    if (r.rejectionReasons) {
      r.rejectionReasons = r.rejectionReasons.filter((c) => {
        const lost = check(c);
        if (lost) toUnknown(c);
        return !lost;
      });
    }
  }
  out.requirements = out.requirements.filter((r) => !dropped.has(r.id));
  out.unknowns = [...out.unknowns, ...unknowns];
  return { draft: out, demoted };
}

async function checkOne(url: string, deps: { fetch: typeof fetch; lookup?: Lookup }): Promise<LinkResult> {
  const checkedAt = new Date().toISOString();
  try {
    let res = await safeFetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) }, deps);
    if ([403, 405, 501].includes(res.status)) {
      res = await safeFetch(url, { method: "GET", signal: AbortSignal.timeout(5000) }, deps);
      await res.body?.cancel().catch(() => undefined);
    }
    return { ok: res.ok, status: res.status, checkedAt };
  } catch {
    return { ok: false, checkedAt };
  }
}

/** Request every cited URL once (concurrency 5). Never throws. */
export async function linkCheck(urls: string[], deps: { fetch: typeof fetch; lookup?: Lookup }): Promise<Record<string, LinkResult>> {
  const unique = [...new Set(urls)];
  const out: Record<string, LinkResult> = {};
  let i = 0;
  const worker = async () => {
    while (i < unique.length) {
      const url = unique[i++];
      out[url] = await checkOne(url, deps);
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, unique.length) }, worker));
  return out;
}
