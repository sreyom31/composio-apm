import { z } from "zod";
import { demoStages } from "@/lib/pipeline/demo-stages";
import { startRun } from "@/lib/pipeline/run";
import { defaultStages } from "@/lib/pipeline/stages";
import { getStore } from "@/lib/store";

const Body = z.object({
  input: z.string().trim().min(1).max(300).optional(),
  intent: z.string().trim().max(500).optional(),
  force: z.boolean().optional(),
  slug: z.string().regex(/^[a-z0-9-]{1,60}$/).optional(),
  retryOf: z.string().regex(/^run_[a-z0-9]{6,24}$/).optional(),
});

/** Dev without an OpenAI key replays a fixture so the UI can be exercised. */
function useDemo(): boolean {
  return process.env.NODE_ENV !== "production" && !process.env.OPENAI_API_KEY;
}

function clientIp(req: Request): string {
  return req.headers.get("fly-client-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter an app name or website." }, { status: 400 });
  const store = getStore();
  let { input, intent, slug } = parsed.data;
  let force = parsed.data.force;
  if (parsed.data.retryOf) {
    const prev = await store.getRun(parsed.data.retryOf);
    if (!prev) return Response.json({ error: "That investigation has expired. Start a new one." }, { status: 404 });
    ({ input, intent, slug } = { input: prev.input, intent: prev.intent, slug: prev.slug });
    force = true;
  }
  if (!input) return Response.json({ error: "Enter an app name or website." }, { status: 400 });
  const result = await startRun(
    { raw: input, intent: intent || undefined, force, slug, ip: clientIp(req) },
    { store, stages: useDemo() ? demoStages() : defaultStages() },
  );
  if (result.reason === "rate-limited") {
    return Response.json({ error: "You've started 10 investigations this hour, or we've hit today's limit. Try again later, or open a guide from the library." }, { status: 429 });
  }
  return Response.json(result);
}
