import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/report/ReportView";
import { loadReport } from "@/lib/report/load";

async function ReportLoader({ params, searchParams }: PageProps<"/r/[reportId]">) {
  const { reportId } = await params;
  const { path } = await searchParams;
  const report = await loadReport(reportId);
  if (!report) notFound();
  return <ReportView report={report} pathId={typeof path === "string" ? path : undefined} />;
}

export default function Page(props: PageProps<"/r/[reportId]">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-6 py-12 text-sm text-zinc-500">Loading report…</p>}>
      <ReportLoader {...props} />
    </Suspense>
  );
}
