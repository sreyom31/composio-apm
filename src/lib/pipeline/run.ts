import type { LinkResult, ReportDraft, ReportVersion, SourceRecord } from "@/lib/report/schema";
import { allowRun } from "@/lib/ratelimit";
import type { Store } from "@/lib/store/types";
import { quoteCheck } from "./checks";
import { citedUrls, composeVersion, emptyDraft, newReportId } from "./compose";
import type { ComposioResult } from "./composio";
import type { ConditionVerdict } from "./condition-check";
import { normalizeInput, type NormalizedInput } from "./normalize";
import type { ResearchEvent, ResearchResult } from "./research";
import type { ResolvedApp } from "./resolve";

export const CACHE_DAYS = 30;
export const RUN_BUDGET_MS = 240_000;

/** The stage functions with their dependencies already bound (see stages.ts). */
export type Stages = {
  resolve: (n: NormalizedInput) => Promise<ResolvedApp>;
  composio: (app: ResolvedApp) => Promise<ComposioResult>;
  research: (input: { app: ResolvedApp; composio: ComposioResult; intent?: string }, onEvent: (e: ResearchEvent) => void) => Promise<ResearchResult>;
  write: (input: { app: ResolvedApp; composio: ComposioResult; intent?: string; research: ResearchResult }) => Promise<ReportDraft>;
  conditions: (draft: ReportDraft, sources: SourceRecord[]) => Promise<{ draft: ReportDraft; verdicts: ConditionVerdict[] }>;
  links: (urls: string[]) => Promise<Record<string, LinkResult>>;
};

export type RunDeps = { store: Store; stages: Stages; budgetMs?: number };

type Partial = { app?: ResolvedApp; composio?: ComposioResult; research?: ResearchResult; draft?: ReportDraft };

const STAGE_TEXT: Record<string, string> = {
  resolve: "Identifying the app",
  composio: "Checking whether Composio has a managed OAuth app",
  research: "Researching the provider's developer docs and community posts",
  write: "Writing the guide",
  check: "Checking every quote against its source and testing links",
  save: "Saving the report",
};

/** A report-shaped preview for the investigation room (no page text). */
function preview(state: Partial, intent?: string): ReportVersion | null {
  if (!state.app || !state.composio || !state.draft) return null;
  const sources = (state.research?.registry.all() ?? []).map((s) => ({ ...s, text: "" }));
  return composeVersion({ app: state.app, composio: state.composio, intent, draft: state.draft, sources, links: {}, complete: false, id: "preview" });
}

async function savePartial(runId: string, state: Partial, input: { input: string; intent?: string }, reason: string, store: Store) {
  const app = state.app ?? { name: input.input, slug: normalizeInput(input.input).slug, domain: normalizeInput(input.input).domain ?? "", confidence: "low" as const };
  const composio = state.composio ?? { managed: "unknown" as const };
  const draft = state.draft ?? emptyDraft(app, composio, reason);
  const version = composeVersion({ app, composio, intent: input.intent, draft, sources: state.research?.registry.all() ?? [], links: {}, complete: false });
  await store.saveVersion(version);
  await store.updateRun(runId, { status: "incomplete", reportId: version.id });
  await store.appendEvent(runId, { type: "incomplete", message: `The investigation stopped early: ${reason}. We saved what we found.`, data: { reportId: version.id } });
}

/** Runs the six stages, writing state and events to the store. Never throws. */
export async function runPipeline(runId: string, input: { input: string; intent?: string }, deps: RunDeps): Promise<void> {
  const { store, stages } = deps;
  const state: Partial = {};
  const started = Date.now();
  const budget = deps.budgetMs ?? RUN_BUDGET_MS;
  const emit = (e: Parameters<Store["appendEvent"]>[1]) => store.appendEvent(runId, e);
  const heartbeat = setInterval(() => void store.updateRun(runId, { heartbeatAt: new Date().toISOString() }), 10_000);

  const stage = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    if (Date.now() - started > budget) throw new Error("time budget reached");
    await emit({ type: "stage", message: STAGE_TEXT[name], data: { stage: name, status: "start" } });
    const out = await fn();
    await store.putStage(runId, name, name === "research" ? { notes: (out as ResearchResult).notes, sources: (out as ResearchResult).registry.all() } : out);
    await emit({ type: "stage", message: `${STAGE_TEXT[name]}: done`, data: { stage: name, status: "end" } });
    return out;
  };

  try {
    const n = normalizeInput(input.input);
    state.app = await stage("resolve", () => stages.resolve(n));
    await emit({ type: "finding", message: `Investigating ${state.app.name} (${state.app.domain})`, data: { app: state.app } });

    state.composio = await stage("composio", () => stages.composio(state.app!));
    await emit({
      type: "finding",
      message:
        state.composio.managed === "yes"
          ? `Composio already runs a managed OAuth app for ${state.app.name}.`
          : state.composio.managed === "no"
            ? `Composio has no managed OAuth app for ${state.app.name}, so you'll need your own.`
            : `Couldn't confirm whether Composio manages ${state.app.name}.`,
      data: { composio: state.composio },
    });

    state.research = await stage("research", () =>
      stages.research({ app: state.app!, composio: state.composio!, intent: input.intent }, (e) => void emit(e)),
    );
    state.draft = await stage("write", () => stages.write({ app: state.app!, composio: state.composio!, intent: input.intent, research: state.research! }));
    await emit({ type: "draft", message: "First draft of the guide", data: preview(state, input.intent) });

    const sources = state.research.registry.all();
    let links: Record<string, LinkResult> = {};
    await stage("check", async () => {
      const q = quoteCheck(state.draft!, sources);
      if (q.demoted.length) {
        await emit({ type: "warning", message: `${q.demoted.length} statement(s) didn't match their source and were moved to "What we couldn't establish".` });
      }
      const c = await stages.conditions(q.draft, sources);
      const fixed = c.verdicts.filter((v) => v.verdict !== "supported").length;
      if (fixed) await emit({ type: "warning", message: `${fixed} condition(s) corrected or removed after checking the sources.` });
      links = await stages.links(citedUrls(c.draft, sources));
      state.draft = c.draft;
      return { demoted: q.demoted, verdicts: c.verdicts };
    });
    await emit({ type: "draft", message: "Checked guide", data: preview(state, input.intent) });

    const version = await stage("save", async () => {
      const v = composeVersion({ app: state.app!, composio: state.composio!, intent: input.intent, draft: state.draft!, sources, links, complete: true });
      await store.saveVersion(v);
      return { reportId: v.id };
    });
    await store.updateRun(runId, { status: "done", reportId: version.reportId });
    await emit({ type: "done", message: "Your guide is ready", data: { reportId: version.reportId } });
  } catch (e) {
    await savePartial(runId, state, input, (e as Error).message || "unknown error", store);
  } finally {
    clearInterval(heartbeat);
  }
}

/** Rebuild a partial version from stored stage outputs (for runs whose job disappeared). */
export async function markStale(runId: string, store: Store): Promise<void> {
  const run = await store.getRun(runId);
  if (!run || run.status !== "running") return;
  const app = await store.getStage<ResolvedApp>(runId, "resolve");
  const composio = await store.getStage<ComposioResult>(runId, "composio");
  const draft = await store.getStage<ReportDraft>(runId, "write");
  const research = await store.getStage<{ notes: string; sources: SourceRecord[] }>(runId, "research");
  const fallbackApp: ResolvedApp = app ?? { name: run.input, slug: run.slug, domain: "", confidence: "low" };
  const fallbackComposio: ComposioResult = composio ?? { managed: "unknown" };
  const version = composeVersion({
    app: fallbackApp,
    composio: fallbackComposio,
    intent: run.intent,
    draft: draft ?? emptyDraft(fallbackApp, fallbackComposio, "the server stopped during the investigation"),
    sources: research?.sources ?? [],
    links: {},
    complete: false,
    id: newReportId(),
  });
  await store.saveVersion(version);
  await store.updateRun(runId, { status: "incomplete", reportId: version.id });
  await store.appendEvent(runId, { type: "incomplete", message: "The investigation stopped unexpectedly. We saved what we found.", data: { reportId: version.id } });
}

export type StartResult = { runId?: string; reportId?: string; reason?: "rate-limited" };

/** Start (or reuse) an investigation. Cached and in-flight results don't count against the rate limit. */
export async function startRun(
  input: { raw: string; intent?: string; ip: string; force?: boolean },
  deps: RunDeps & { allow?: (ip: string) => Promise<boolean> },
): Promise<StartResult> {
  const n = normalizeInput(input.raw);
  const { store } = deps;
  if (!input.force) {
    const cached = await store.latestForSlug(n.slug);
    if (cached && cached.complete && Date.now() - Date.parse(cached.createdAt) < CACHE_DAYS * 86_400_000) return { reportId: cached.id };
  }
  const active = await store.activeRunForSlug(n.slug);
  if (active) return { runId: active };
  if (!(await (deps.allow ?? allowRun)(input.ip))) return { reason: "rate-limited" };

  const now = new Date().toISOString();
  const runId = `run_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await store.createRun({ id: runId, slug: n.slug, input: input.raw, intent: input.intent, status: "running", startedAt: now, heartbeatAt: now });
  void runPipeline(runId, { input: input.raw, intent: input.intent }, deps);
  return { runId };
}
