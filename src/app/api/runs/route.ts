import { z } from "zod";
import { startRun } from "@/lib/pipeline/run";
import { defaultStages } from "@/lib/pipeline/stages";
import { demoStages } from "@/lib/pipeline/demo-stages";
import { getStore } from "@/lib/store";

const Body = z.object({ input: z.string().trim().min(1).max(300), intent: z.string().trim().max(500).optional(), force: z.boolean().optional() });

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
  const { input, intent, force } = parsed.data;
  const result = await startRun({ raw: input, intent: intent || undefined, force, ip: clientIp(req) }, { store: getStore(), stages: useDemo() ? demoStages() : defaultStages() });
  if (result.reason === "rate-limited") {
    return Response.json({ error: "You've started 10 investigations this hour. Try again later, or open a guide from the library." }, { status: 429 });
  }
  return Response.json(result);
}
