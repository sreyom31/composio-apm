import { z } from "zod";
import { mapIntent } from "@/lib/pipeline/intent";
import { models } from "@/lib/pipeline/models";
import { allowIntent } from "@/lib/ratelimit";
import { getStore } from "@/lib/store";

const Body = z.object({ intent: z.string().trim().min(3).max(500) });

export async function POST(req: Request, { params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Describe what your agent should do." }, { status: 400 });
  const ip = req.headers.get("fly-client-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!(await allowIntent(ip))) return Response.json({ error: "Too many changes this hour. Try again later." }, { status: 429 });
  const report = await getStore().getVersion(reportId);
  if (!report) return Response.json({ error: "Report not found." }, { status: 404 });
  if (!process.env.OPENAI_API_KEY) return Response.json({ notCovered: true });
  return Response.json(await mapIntent(report, parsed.data.intent, { model: models().write }));
}
