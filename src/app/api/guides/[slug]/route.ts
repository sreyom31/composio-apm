import { toPublicJson } from "@/lib/report/public";
import { getStore } from "@/lib/store";

/** Latest version of a guide as JSON; accepts /api/guides/<slug> and /api/guides/<slug>.json. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const report = await getStore().latestForSlug(slug.replace(/\.json$/, ""));
  if (!report) return Response.json({ error: "No guide for this app yet." }, { status: 404 });
  return Response.json(toPublicJson(report));
}
