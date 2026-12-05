import { generateText } from "ai";
import { conditionCheck } from "./condition-check";
import { checkComposio } from "./composio";
import { fetchPage } from "./fetch-page";
import { linkCheck } from "./checks";
import { models, webSearchTool } from "./models";
import { runResearch } from "./research";
import { resolveApp, type SearchFn } from "./resolve";
import type { Stages } from "./run";
import { writeGuide } from "./write-guide";

/** One web search through the model's built-in tool, returning result URLs. */
function modelSearch(): SearchFn {
  return async (q) => {
    const result = await generateText({
      model: models().research,
      prompt: `Search the web for: ${q}. Reply with the single most relevant official URL.`,
      tools: { web_search: webSearchTool() },
      toolChoice: { type: "tool", toolName: "web_search" },
      abortSignal: AbortSignal.timeout(25_000),
    });
    return result.sources.flatMap((s) => (s.sourceType === "url" ? [{ title: s.title ?? s.url, url: s.url }] : []));
  };
}

/** Production wiring of the stage functions. */
export function defaultStages(): Stages {
  const m = models();
  return {
    resolve: (n) => resolveApp(n, { search: modelSearch() }),
    composio: (app) => checkComposio(app, { fetch, apiKey: process.env.COMPOSIO_API_KEY }),
    research: (input, onEvent) =>
      runResearch(input, { model: m.research, fetchPage: (url) => fetchPage(url, { fetch }), onEvent, webSearch: webSearchTool() }),
    write: (input) => writeGuide(input, { model: m.write }),
    conditions: (draft, sources) => conditionCheck(draft, sources, { model: m.write }),
    links: (urls) => linkCheck(urls, { fetch }),
  };
}
