import type { LinkResult, ReportDraft, ReportVersion, SourceRecord } from "@/lib/report/schema";
import { allowRun } from "@/lib/ratelimit";
import type { Store } from "@/lib/store/types";
import { quoteCheck, sanitizeDraft } from "./checks";
import { citedUrls, composeVersion, emptyDraft, newReportId } from "./compose";
import type { ComposioResult } from "./composio";
import type { ConditionVerdict } from "./condition-check";
import { normalizeInput, type NormalizedInput } from "./normalize";
import type { ResearchEvent, ResearchResult } from "./research";
import { AppNotFoundError, type ResolvedApp } from "./resolve";
import { WriteGuideError } from "./write-guide";

export const CACHE_DAYS = 30;
export const RUN_BUDGET_MS = 330_000;

/** The stage functions with their dependencies already bound (see stages.ts). */
export type Stages = {
  resolve: (n: NormalizedInput) => Promise<ResolvedApp>;
  composio: (app: ResolvedApp) => Promise<ComposioResult>;
  research: (input: { app: ResolvedApp; composio: ComposioResult; intent?: string }, onEvent: (e: ResearchEvent) => void) => Promise<ResearchResult>;
  write: (input: { app: ResolvedApp; composio: ComposioResult; intent?: string; research: ResearchResult }) => Promise<ReportDraft>;
  conditions: (draft: ReportDraft, sources: SourceRecord[]) => Promise<{ draft: ReportDraft; verdicts: ConditionVerdict[] }>;
  links: (urls: string[]) => Promise<Record<string, LinkResult>>;
};

type StageName = "resolve" | "composio" | "research" | "write" | "check" | "save";

/** Per-stage limits so a hung model or network call can't hang a run (spec 7.8). */
export const STAGE_TIMEOUTS_MS: Record<StageName, number> = {
  resolve: 30_000,
  composio: 10_000,
  research: 170_000,
  write: 170_000,
  check: 90_000,
  save: 15_000,
};

export type RunDeps = { store: Store; stages: Stages; budgetMs?: number; stageTimeoutsMs?: Partial<Record<StageName, number>> };
export type RunInput = { input: string; intent?: string; slug?: string };

type RunState = { app?: ResolvedApp; composio?: ComposioResult; research?: ResearchResult; draft?: ReportDraft };

class StageTimeout extends Error {
  constructor(readonly stage: StageName) {
    super(`${stage} timed out`);
  }
}

const STAGE_TEXT: Record<StageName, string> = {
  resolve: "Identifying the app",
  composio: "Checking whether Composio has a managed OAuth app",
  research: "Researching the provider's developer docs and community posts",
  write: "Writing the guide and checking every quote against its source",
  check: "Checking conditions against the sources and testing links",
  save: "Saving the report",
};

/** Plain-language reason for the public page; raw errors stay in the server log. */
function publicReason(e: unknown): string {
  if (e instanceof StageTimeout) return e.stage === "research" ? "the research took too long" : "a step took too long";
  if (e instanceof WriteGuideError) return "the guide couldn't be written from what we found";
  return "something went wrong on our side";
}

/** Code rules applied to every draft before anyone sees it: no model-made "tested", safe links, real quotes. */
function checkDraft(draft: ReportDraft, app: ResolvedApp, sources: SourceRecord[]) {
  return quoteCheck(sanitizeDraft(draft, app, sources), sources);
}

/** A report-shaped preview for the investigation room (no page text). */
function preview(state: RunState, intent?: string): ReportVersion | null {
  if (!state.app || !state.composio || !state.draft) return null;
  const sources = (state.research?.registry.all() ?? []).map((s) => ({ ...s, text: "" }));
  return composeVersion({ app: state.app, composio: state.composio, intent, draft: state.draft, sources, links: {}, complete: false, id: "preview" });
}

async function savePartial(runId: string, state: RunState, input: RunInput, reason: string, store: Store) {
  const n = normalizeInput(input.input);
  const app = state.app ?? { name: input.input, slug: input.slug ?? n.slug, domain: n.domain ?? "", confidence: "low" as const };
  const composio = state.composio ?? { managed: "unknown" as const };
  const sources = state.research?.registry.all() ?? [];
  // state.draft is always already checked (see runPipeline); the empty draft has no claims.
  const draft = state.draft ?? emptyDraft(app, composio, `The investigation stopped early: ${reason}.`);
  const version = composeVersion({ app, composio, intent: input.intent, draft, sources, links: {}, complete: false });
  await store.saveVersion(version);
  await store.updateRun(runId, { status: "incomplete", reportId: version.id });
  await store.appendEvent(runId, { type: "incomplete", message: `The investigation stopped early: ${reason}. We saved what we found.`, data: { reportId: version.id } });
}

/** Runs the six stages, writing state and events to the store. Never throws. */
export async function runPipeline(runId: string, input: RunInput, deps: RunDeps): Promise<void> {
  const { store, stages } = deps;
  const state: RunState = {};
  const started = Date.now();
  const budget = deps.budgetMs ?? RUN_BUDGET_MS;
  const timeouts = { ...STAGE_TIMEOUTS_MS, ...deps.stageTimeoutsMs };
  const emit = (e: Parameters<Store["appendEvent"]>[1]) => store.appendEvent(runId, e);
  const emitSafe = (e: Parameters<Store["appendEvent"]>[1]) => void emit(e).catch((err) => console.error("event append failed", err));
  const heartbeat = setInterval(() => void store.heartbeat(runId).catch(() => undefined), 10_000);

  const stage = async <T>(name: StageName, fn: () => Promise<T>): Promise<T> => {
    if (Date.now() - started > budget) throw new StageTimeout(name);
    await emit({ type: "stage", message: STAGE_TEXT[name], data: { stage: name, status: "start" } });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const out = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new StageTimeout(name)), timeouts[name]);
      }),
    ]).finally(() => clearTimeout(timer));
    await store.putStage(runId, name, name === "research" ? { notes: (out as ResearchResult).notes, sources: (out as ResearchResult).registry.all() } : out);
    await emit({ type: "stage", message: `${STAGE_TEXT[name]}: done`, data: { stage: name, status: "end" } });
    return out;
  };

  try {
    const n = normalizeInput(input.input);
    const resolved = await stage("resolve", () => stages.resolve(n));
    state.app = input.slug ? { ...resolved, slug: input.slug } : resolved;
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

    state.research = await stage("research", () => stages.research({ app: state.app!, composio: state.composio!, intent: input.intent }, emitSafe));
    const sources = state.research.registry.all();

    // The quote check is pure code and runs inside the write stage, so no unchecked draft is ever saved or shown.
    state.draft = await stage("write", async () => {
      const raw = await stages.write({ app: state.app!, composio: state.composio!, intent: input.intent, research: state.research! });
      const q = checkDraft(raw, state.app!, sources);
      if (q.demoted.length) {
        emitSafe({ type: "warning", message: `${q.demoted.length} statement(s) didn't match their source and were moved to "What we couldn't establish".` });
      }
      return q.draft;
    });
    await emit({ type: "draft", message: "First draft of the guide", data: preview(state, input.intent) });

    let links: Record<string, LinkResult> = {};
    await stage("check", async () => {
      const c = await stages.conditions(state.draft!, sources);
      const fixed = c.verdicts.filter((v) => v.verdict !== "supported").length;
      if (fixed) emitSafe({ type: "warning", message: `${fixed} condition(s) corrected or removed after checking the sources.` });
      links = await stages.links(citedUrls(c.draft, sources));
      state.draft = c.draft;
      return c.draft;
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
    console.error(`run ${runId} stopped`, e);
    try {
      if (e instanceof AppNotFoundError) {
        await store.updateRun(runId, { status: "incomplete" });
        await emit({ type: "incomplete", message: "Couldn't find a product called that. Try its website." });
      } else {
        await savePartial(runId, state, input, publicReason(e), store);
      }
    } catch (saveErr) {
      console.error(`run ${runId}: saving the partial result failed`, saveErr);
    }
  } finally {
    clearInterval(heartbeat);
  }
}

/** Rebuild a partial version from stored stage outputs (for runs whose job disappeared). */
export async function markStale(runId: string, store: Store): Promise<void> {
  const run = await store.getRun(runId);
  if (!run || run.status !== "running") return;
  await store.updateRun(runId, { status: "incomplete" });
  const app = await store.getStage<ResolvedApp>(runId, "resolve");
  const composio = await store.getStage<ComposioResult>(runId, "composio");
  // Stored "write" and "check" outputs are already quote-checked drafts.
  const draft = (await store.getStage<ReportDraft>(runId, "check")) ?? (await store.getStage<ReportDraft>(runId, "write"));
  const research = await store.getStage<{ notes: string; sources: SourceRecord[] }>(runId, "research");
  const fallbackApp: ResolvedApp = app ?? { name: run.input, slug: run.slug, domain: "", confidence: "low" };
  const fallbackComposio: ComposioResult = composio ?? { managed: "unknown" };
  const sources = research?.sources ?? [];
  const version = composeVersion({
    app: fallbackApp,
    composio: fallbackComposio,
    intent: run.intent,
    draft: draft ? checkDraft(draft, fallbackApp, sources).draft : emptyDraft(fallbackApp, fallbackComposio, "The server stopped during the investigation."),
    sources,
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
  input: { raw: string; intent?: string; ip: string; force?: boolean; slug?: string },
  deps: RunDeps & { allow?: (ip: string) => Promise<boolean> },
): Promise<StartResult> {
  const slug = input.slug ?? normalizeInput(input.raw).slug;
  const { store } = deps;
  // A goal doesn't skip the cache: the page maps it onto the paths already researched (spec 7.7),
  // so a hand-checked guide is never bypassed for an unchecked one. Re-investigating is opt-in (force).
  if (!input.force) {
    const cached = await store.latestForSlug(slug);
    if (cached && cached.complete && Date.now() - Date.parse(cached.createdAt) < CACHE_DAYS * 86_400_000) return { reportId: cached.id };
  }
  const active = await store.activeRunForSlug(slug);
  if (active) return { runId: active };
  if (!(await (deps.allow ?? allowRun)(input.ip))) return { reason: "rate-limited" };

  const now = new Date().toISOString();
  const runId = `run_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const owner = await store.claimSlug(slug, runId);
  if (owner) return { runId: owner };
  await store.createRun({ id: runId, slug, input: input.raw, intent: input.intent, status: "running", startedAt: now, heartbeatAt: now });
  void runPipeline(runId, { input: input.raw, intent: input.intent, slug: input.slug }, deps);
  return { runId };
}
