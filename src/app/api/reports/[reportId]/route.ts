import { toPublicJson } from "@/lib/report/public";
import { getStore } from "@/lib/store";

export async function GET(_req: Request, { params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const report = await getStore().getVersion(reportId.replace(/\.json$/, ""));
  if (!report) return Response.json({ error: "Report not found." }, { status: 404 });
  return Response.json(toPublicJson(report));
}
