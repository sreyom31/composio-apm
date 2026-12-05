import { openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

export const DEFAULT_MODEL = "gpt-6.2-astra";

/** Model handles from env (MODEL_RESEARCH, MODEL_WRITE), via the AI SDK OpenAI provider. */
export function models(): { research: LanguageModel; write: LanguageModel } {
  return {
    research: openai(process.env.MODEL_RESEARCH || DEFAULT_MODEL),
    write: openai(process.env.MODEL_WRITE || DEFAULT_MODEL),
  };
}

/** OpenAI's built-in web search tool (provider-executed). */
export function webSearchTool() {
  return openai.tools.webSearch({ searchContextSize: "medium" });
}
