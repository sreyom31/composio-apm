import type { Claim, LinkResult, ReportDraft, SourceRecord, Unknown } from "@/lib/report/schema";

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

/** True when the quote appears in the text; "..." or "…" in a quote matches any gap, in order. */
export function quoteFound(quote: string, text: string): boolean {
  const hay = normalizeForMatch(text);
  const parts = normalizeForMatch(quote)
    .split(/\s*(?:\.\.\.|…)\s*/)
    .filter(Boolean);
  if (!parts.length) return false;
  let from = 0;
  for (const p of parts) {
    const at = hay.indexOf(p, from);
    if (at < 0) return false;
    from = at + p.length;
  }
  return true;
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

  for (const s of out.baseSteps) check(s.why);
  for (const r of out.requirements) {
    for (const s of r.steps) check(s.why);
    if (r.condition && check(r.condition)) {
      toUnknown(r.condition);
      r.condition = undefined;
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
  out.unknowns = [...out.unknowns, ...unknowns];
  return { draft: out, demoted };
}

async function checkOne(url: string, f: typeof fetch): Promise<LinkResult> {
  const checkedAt = new Date().toISOString();
  try {
    let res = await f(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(5000) });
    if ([403, 405, 501].includes(res.status)) {
      res = await f(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(5000) });
    }
    return { ok: res.ok, status: res.status, checkedAt };
  } catch {
    return { ok: false, checkedAt };
  }
}

/** Request every cited URL once (concurrency 5). Never throws. */
export async function linkCheck(urls: string[], deps: { fetch: typeof fetch }): Promise<Record<string, LinkResult>> {
  const unique = [...new Set(urls)];
  const out: Record<string, LinkResult> = {};
  let i = 0;
  const worker = async () => {
    while (i < unique.length) {
      const url = unique[i++];
      out[url] = await checkOne(url, deps.fetch);
    }
  };
  await Promise.all(Array.from({ length: Math.min(5, unique.length) }, worker));
  return out;
}
