import { markStale } from "@/lib/pipeline/run";
import { getStore } from "@/lib/store";

const STALE_MS = 60_000;
const POLL_MS = 500;
const MAX_STREAM_MS = 10 * 60_000;

/** Server-sent events for a run, resumable from ?from=N or Last-Event-ID. */
export async function GET(req: Request, { params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const store = getStore();
  if (!(await store.getRun(runId))) return Response.json({ error: "Run not found." }, { status: 404 });

  const url = new URL(req.url);
  let last = Number(req.headers.get("last-event-id") ?? url.searchParams.get("from") ?? 0) || 0;
  const encoder = new TextEncoder();
  const started = Date.now();
  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        while (!cancelled && !req.signal.aborted && Date.now() - started < MAX_STREAM_MS) {
          const events = await store.readEvents(runId, last);
          let finished = false;
          for (const e of events) {
            if (cancelled) break;
            controller.enqueue(encoder.encode(`id: ${e.seq}\ndata: ${JSON.stringify(e)}\n\n`));
            last = e.seq;
            if (e.type === "done" || e.type === "incomplete") finished = true;
          }
          if (finished) break;
          const run = await store.getRun(runId);
          if (run && run.status !== "running" && events.length === 0) break;
          if (run?.status === "running" && Date.now() - Date.parse(run.heartbeatAt) > STALE_MS) {
            await markStale(runId, store);
            continue;
          }
          await new Promise((r) => setTimeout(r, POLL_MS));
        }
      } finally {
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" },
  });
}
