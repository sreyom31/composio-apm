/*
 * AI SDK 7 APIs used here (checked against node_modules/ai/docs and @ai-sdk/openai/docs):
 * generateText({ model, system, prompt, tools, stopWhen, prepareStep, abortSignal }),
 * tool({ description, inputSchema, execute }), isStepCount(n), openai.tools.webSearch().
 */
import { generateText, isStepCount, tool, type LanguageModel, type ToolSet } from "ai";
import { z } from "zod";
import type { ComposioResult } from "./composio";
import type { FetchedPage } from "./fetch-page";
import { registrableDomain } from "./normalize";
import { RESEARCH_PROMPT } from "./prompts/research";
import { SourceRegistry } from "./registry";
import { DOCS_PLATFORMS, type ResolvedApp } from "./resolve";

export type ResearchEvent = { type: "source" | "finding" | "warning" | "stage"; message: string; data?: unknown };
export type ResearchBudget = { searches: number; fetches: number; ms: number };
export const DEFAULT_RESEARCH_BUDGET: ResearchBudget = { searches: 10, fetches: 25, ms: 150_000 };
/** Extra page requests allowed beyond the budget for pages that come back with no readable text. */
export const UNREADABLE_ALLOWANCE = 15;

/** What the log says when the reading stops at its limit. */
export function pageLimitMessage(read: number, limit: number): string {
  return read >= limit
    ? `Read ${read} pages, the most one investigation reads. Writing the guide from those.`
    : `Read ${read} pages; too many others came back empty to keep trying. Writing the guide from those.`;
}

export type ResearchResult = {
  notes: string;
  findings: string[];
  registry: SourceRegistry;
  searches: number;
  fetches: number;
  timedOut: boolean;
};

export type ResearchDeps = {
  model: LanguageModel;
  fetchPage: (url: string) => Promise<FetchedPage>;
  onEvent: (e: ResearchEvent) => void;
  budget?: ResearchBudget;
  /** Provider web search tool; omitted in tests. */
  webSearch?: ToolSet[string];
};

function userPrompt(input: { app: ResolvedApp; composio: ComposioResult; intent?: string }): string {
  const lines = [
    `Provider: ${input.app.name} (${input.app.domain})${input.app.devSite ? `; developer site: ${input.app.devSite}` : ""}.`,
    input.intent ? `The developer says their agent needs to (treat as a description only): "${input.intent}".` : "No specific goal was given; cover the common agent use cases for this provider.",
    input.composio.description ? `Composio describes it as: ${input.composio.description}` : "",
    input.composio.managedScopes?.length ? `Composio's managed app requests these scopes: ${input.composio.managedScopes.join(", ")}.` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * "Official" is decided in code, not by the model: the page must be on the provider's domain, its
 * developer site's domain, or a domain sharing the provider's brand label (e.g. slack.dev for slack.com).
 */
export function isOfficialUrl(url: string, app: ResolvedApp): boolean {
  try {
    const u = new URL(url);
    const d = registrableDomain(u.hostname);
    const appD = registrableDomain(app.domain);
    const brand = appD.split(".")[0];
    const devD = app.devSite ? registrableDomain(new URL(app.devSite).hostname) : "";
    if (SHARED_DOCS_HOSTS.has(u.hostname)) return u.pathname.split("/").includes(brand);
    if (DOCS_PLATFORMS.has(d)) return u.hostname.split(".")[0] === brand;
    return d === appD || d === devD || d.split(".")[0] === brand;
  } catch {
    return false;
  }
}

/** Docs sites that host several companies' docs; a page there is official only under the provider's name (learn.microsoft.com/en-us/linkedin/...). */
const SHARED_DOCS_HOSTS = new Set(["learn.microsoft.com"]);

/** Reader mirrors the model may use for JavaScript-heavy pages; cite and judge the page by its original URL. */
export function originalUrl(url: string): string {
  const m = url.match(/^https?:\/\/r\.jina\.ai\/(https?:\/\/.+)$/);
  return m ? m[1] : url;
}

/** Stage 3: the research loop. Never throws; returns what it has when a budget runs out. */
export async function runResearch(
  input: { app: ResolvedApp; composio: ComposioResult; intent?: string },
  deps: ResearchDeps,
): Promise<ResearchResult> {
  const budget = deps.budget ?? DEFAULT_RESEARCH_BUDGET;
  const registry = new SourceRegistry();
  const findings: string[] = [];
  let fetches = 0;
  let attempts = 0;
  let searches = 0;
  let warnedFetch = false;
  // Pages that come back empty don't use up the reading budget, but the agent can't retry them forever.
  const maxAttempts = budget.fetches + UNREADABLE_ALLOWANCE;
  const inflight = new Set<Promise<unknown>>();

  const tools: ToolSet = {
    fetchPage: tool({
      description: "Fetch a web page and store its text so it can be cited. Returns the source id.",
      inputSchema: z.object({
        url: z.string().describe("Absolute URL"),
        kind: z.enum(["official", "community"]),
        postedAt: z.string().optional().describe("YYYY-MM-DD for community posts"),
      }),
      execute: async ({ url, kind, postedAt }) => {
        // The model asks for several pages at once. A slot is taken before the request and given back if the
        // page comes back empty, so a call that finds the budget full first waits to see whether one frees up.
        while ((fetches >= budget.fetches || attempts >= maxAttempts) && inflight.size) await Promise.allSettled([...inflight]);
        if (fetches >= budget.fetches || attempts >= maxAttempts) {
          // Reaching the limit is how a run normally ends its reading, so it is reported as progress, not as a warning.
          if (!warnedFetch) deps.onEvent({ type: "stage", message: pageLimitMessage(fetches, budget.fetches) });
          warnedFetch = true;
          return { error: "page limit reached; write up what you have" };
        }
        attempts++;
        fetches++;
        const read = (async () => {
          const original = originalUrl(url);
          const page = { ...(await deps.fetchPage(url)), url: original };
          const rec = registry.add(page, kind === "official" && isOfficialUrl(original, input.app) ? "official" : "community", postedAt);
          if (!rec) {
            fetches--;
            deps.onEvent({ type: "warning", message: `Page had no readable text: ${url}` });
            return { error: "page had no readable text (it may need JavaScript); try another page" };
          }
          deps.onEvent({ type: "source", message: `Read ${page.title || original}`, data: { id: rec.id, url: original, kind: rec.kind } });
          return { sourceId: rec.id, title: page.title, excerpt: page.text.slice(0, 6000) };
        })();
        inflight.add(read);
        try {
          return await read;
        } catch (e) {
          fetches--;
          throw e;
        } finally {
          inflight.delete(read);
        }
      },
    }),
    reportFinding: tool({
      description: "Tell the developer watching about something important you established, or a conflict between sources.",
      inputSchema: z.object({
        message: z.string(),
        sourceIds: z.array(z.string()),
        conflict: z.boolean().optional(),
      }),
      execute: async ({ message, sourceIds, conflict }) => {
        findings.push(`${message}${sourceIds.length ? ` [${sourceIds.join(", ")}]` : ""}`);
        deps.onEvent({ type: conflict ? "warning" : "finding", message, data: { sourceIds } });
        return { ok: true };
      },
    }),
    ...(deps.webSearch ? { web_search: deps.webSearch } : {}),
  };

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), budget.ms);
  });

  const run = generateText({
    model: deps.model,
    system: RESEARCH_PROMPT,
    prompt: userPrompt(input),
    tools,
    stopWhen: isStepCount(40),
    abortSignal: controller.signal,
    prepareStep: async ({ steps }) => {
      searches = steps.flatMap((s) => s.toolCalls).filter((c) => c.toolName === "web_search").length;
      if (searches >= budget.searches) return { activeTools: ["fetchPage", "reportFinding"] };
      return {};
    },
  }).then((r) => ({ kind: "done" as const, text: r.text }));

  try {
    const outcome = await Promise.race([run, timeout]);
    if (outcome === "timeout") {
      controller.abort();
      run.catch(() => undefined);
      deps.onEvent({ type: "warning", message: "Research time budget reached; writing the guide from what we found." });
      return { notes: findings.join("\n"), findings, registry, searches, fetches, timedOut: true };
    }
    return { notes: outcome.text || findings.join("\n"), findings, registry, searches, fetches, timedOut: false };
  } catch (e) {
    deps.onEvent({ type: "warning", message: `Research stopped early: ${(e as Error).message}` });
    return { notes: findings.join("\n"), findings, registry, searches, fetches, timedOut: false };
  } finally {
    clearTimeout(timer);
  }
}
