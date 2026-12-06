import { labelOf } from "@/lib/report/derive";
import { selectPath } from "@/lib/report/route";
import type { Claim, LinkResult, ReportDraft, ReportVersion, SourceRecord } from "@/lib/report/schema";
import type { ComposioResult } from "./composio";
import type { ResolvedApp } from "./resolve";

export function newReportId(): string {
  return `r_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

/** A minimal draft for runs that fail before the guide is written. */
export function emptyDraft(app: ResolvedApp, composio: ComposioResult, reason: string): ReportDraft {
  return {
    app: { name: app.name, slug: app.slug, domain: app.domain, devSite: app.devSite },
    status: { testing: "unconfirmed", launch: "unconfirmed" },
    composio: { managed: composio.managed, toolkitSlug: composio.toolkitSlug, managedScopes: composio.managedScopes, authSchemes: composio.authSchemes, coversIntent: "unknown" },
    options: [],
    defaultChoices: {},
    baseSteps: [],
    requirements: [],
    registrationSheet: [],
    artifacts: [],
    unknowns: [{ question: "The full guide couldn't be completed", why: reason, howToSettle: "Re-investigate, or check the provider's developer documentation directly." }],
    confidence: "low",
  };
}

function confidenceOf(v: ReportVersion): ReportVersion["confidence"] {
  if (!v.complete) return "low";
  const path = selectPath(v);
  const claims: Claim[] = [];
  path.steps.forEach((s) => claims.push(s.why));
  for (const r of path.requirements) {
    if (r.condition) claims.push(r.condition);
    if (r.cost) claims.push(r.cost);
    r.rejectionReasons?.forEach((c) => claims.push(c));
  }
  const critical = claims.filter((c) => c.launchCritical);
  if (!critical.length) return "low";
  const strong = critical.filter((c) => ["tested", "documented"].includes(labelOf(c, v.sources))).length;
  if (strong === critical.length) return "high";
  return strong * 2 >= critical.length ? "medium" : "low";
}

/** Stage 6: an immutable report version from the checked draft (spec 7.6). */
export function composeVersion(input: {
  app: ResolvedApp;
  composio: ComposioResult;
  intent?: string;
  draft: ReportDraft;
  sources: SourceRecord[];
  links: Record<string, LinkResult>;
  complete: boolean;
  id?: string;
}): ReportVersion {
  const { draft, composio } = input;
  const v: ReportVersion = {
    ...draft,
    id: input.id ?? newReportId(),
    createdAt: new Date().toISOString(),
    complete: input.complete,
    seeded: false,
    app: { ...draft.app, name: draft.app.name || input.app.name, slug: input.app.slug, domain: input.app.domain, devSite: draft.app.devSite ?? input.app.devSite },
    intent: input.intent || undefined,
    composio: {
      ...draft.composio,
      managed: composio.managed,
      toolkitSlug: composio.toolkitSlug ?? draft.composio.toolkitSlug,
      managedScopes: composio.managedScopes ?? draft.composio.managedScopes,
      authSchemes: composio.authSchemes,
      coversIntent: composio.managed === "yes" ? draft.composio.coversIntent : "no",
    },
    sources: input.sources.map((s) => ({ ...s, link: input.links[s.url] ?? s.link })),
  };
  return { ...v, confidence: confidenceOf(v) };
}

/** URLs a guide cites: sources plus step links. */
export function citedUrls(draft: ReportDraft, sources: SourceRecord[]): string[] {
  const steps = [...draft.baseSteps, ...draft.requirements.flatMap((r) => r.steps)];
  return [...new Set([...sources.map((s) => s.url), ...steps.flatMap((s) => (s.url ? [s.url] : []))])];
}
