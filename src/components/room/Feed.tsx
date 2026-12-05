import type { RunEvent } from "@/lib/store/types";
import { cn } from "@/lib/utils";

const DOT: Record<RunEvent["type"], string> = {
  stage: "bg-zinc-300",
  source: "bg-sky-500",
  finding: "bg-emerald-500",
  warning: "bg-amber-500",
  draft: "bg-violet-500",
  done: "bg-emerald-600",
  incomplete: "bg-rose-500",
};

function host(url: string): string {
  try {
    return new URL(url).hostname + new URL(url).pathname.replace(/\/$/, "");
  } catch {
    return url;
  }
}

export function FeedItem({ e }: { e: RunEvent }) {
  const data = (e.data ?? {}) as { url?: string; status?: string };
  const isStageEnd = e.type === "stage" && data.status === "end";
  return (
    <li className={cn("flex gap-2.5 text-sm", isStageEnd && "text-zinc-400")}>
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", DOT[e.type])} aria-hidden />
      <div className="min-w-0">
        <p className={cn(e.type === "warning" && "text-amber-900", e.type === "finding" && "font-medium text-zinc-900")}>{e.message}</p>
        {e.type === "source" && data.url && (
          <a href={data.url} target="_blank" rel="noreferrer" className="mt-0.5 inline-block max-w-full truncate rounded bg-sky-50 px-1.5 py-px text-xs text-sky-900 ring-1 ring-sky-200">
            {host(data.url)}
          </a>
        )}
      </div>
    </li>
  );
}

export function Feed({ events }: { events: RunEvent[] }) {
  return (
    <ol className="grid gap-2.5" aria-live="polite">
      {events.filter((e) => e.type !== "draft").map((e) => (
        <FeedItem key={e.seq} e={e} />
      ))}
    </ol>
  );
}
