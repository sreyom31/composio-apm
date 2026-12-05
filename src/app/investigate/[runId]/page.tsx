import { Suspense } from "react";
import { Room } from "@/components/room/Room";

async function RoomLoader({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return <Room runId={runId} />;
}

export default function Page(props: { params: Promise<{ runId: string }> }) {
  return (
    <Suspense fallback={null}>
      <RoomLoader {...props} />
    </Suspense>
  );
}
