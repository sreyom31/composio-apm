import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getStore } from "@/lib/store";

async function Latest({ params }: { params: Promise<{ slug: string }> }): Promise<null> {
  const { slug } = await params;
  const report = await getStore().latestForSlug(slug);
  if (!report) notFound();
  redirect(`/r/${report.id}`);
  return null;
}

export default function Page(props: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <Latest {...props} />
    </Suspense>
  );
}
