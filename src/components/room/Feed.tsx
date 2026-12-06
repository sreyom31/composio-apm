"use client";

import { useState } from "react";
import type { RunEvent } from "@/lib/store/types";
import { cn } from "@/lib/utils";

/** Colour only where it means something: findings, warnings, the end. */
const DOT: Record<RunEvent["type"], string> = {
  stage: "bg-zinc-300",
  source: "bg-zinc-300",
  finding: "bg-emerald-500",
  warning: "bg-amber-500",
  draft: "bg-zinc-300",
  done: "bg-emerald-600",
  incomplete: "bg-rose-500",
};

const LATEST = 3;

function host(url: string): string {
  try {
    return new URL(url).hostname + new URL(url).pathname.replace(/\/$/, "");
  } catch {
    return url;
  }
}

export function FeedItem({ e, hiddenOnSmall }: { e: RunEvent; hiddenOnSmall?: boolean }) {
  const data = (e.data ?? {}) as { url?: string; status?: string };
  const isStageEnd = e.type === "stage" && data.status === "end";
  return (
    <li className={cn("gap-2.5 text-sm", hiddenOnSmall ? "hidden lg:flex" : "flex", isStageEnd && "text-zinc-400")}>
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", DOT[e.type])} aria-hidden />
      <div className="min-w-0">
        <p className={cn("break-words", e.type === "warning" && "text-amber-900", e.type === "finding" && "font-medium text-zinc-900")}>{e.message}</p>
        {e.type === "source" && data.url && (
          <a href={data.url} target="_blank" rel="noreferrer" className="mt-0.5 inline-block max-w-full truncate rounded bg-sky-50 px-1.5 py-px text-xs text-sky-900 ring-1 ring-sky-200">
            {host(data.url)}
          </a>
        )}
      </div>
    </li>
  );
}

const UNREAD = "Page had no readable text: ";

/** Pages the agent couldn't read say nothing about the app: one line with the count, the addresses on request. */
function UnreadPages({ urls, hiddenOnSmall }: { urls: string[]; hiddenOnSmall?: boolean }) {
  return (
    <li className={cn("gap-2.5 text-sm", hiddenOnSmall ? "hidden lg:flex" : "flex")} data-testid="unread-pages">
      <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", DOT.warning)} aria-hidden />
      <details className="min-w-0 text-zinc-600">
        <summary className="cursor-pointer">
          {urls.length} {urls.length === 1 ? "page" : "pages"} couldn&apos;t be read
        </summary>
        <ul className="mt-1 grid gap-0.5 text-xs text-zinc-500">
          {urls.map((u) => (
            <li key={u} className="break-all">
              {u}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

type Row = { key: number; event: RunEvent } | { key: number; unread: string[] };

/** Every update on wide screens; the latest three on phones, with "Show all". */
export function Feed({ events }: { events: RunEvent[] }) {
  const [all, setAll] = useState(false);
  const rows: Row[] = [];
  let unread: { key: number; unread: string[] } | null = null;
  for (const e of events) {
    if (e.type === "draft") continue;
    if (e.type === "warning" && e.message.startsWith(UNREAD)) {
      if (!unread) rows.push((unread = { key: e.seq, unread: [] }));
      unread.unread.push(e.message.slice(UNREAD.length));
    } else rows.push({ key: e.seq, event: e });
  }
  const shown = rows;
  const cut = all ? 0 : Math.max(0, shown.length - LATEST);
  return (
    <div>
      {cut > 0 && (
        <button type="button" onClick={() => setAll(true)} className="mb-2 text-xs text-zinc-600 underline underline-offset-4 lg:hidden">
          Show all {shown.length} updates
        </button>
      )}
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-2.5" aria-live="polite">
        {shown.map((row, i) =>
          "unread" in row ? <UnreadPages key={row.key} urls={row.unread} hiddenOnSmall={i < cut} /> : <FeedItem key={row.key} e={row.event} hiddenOnSmall={i < cut} />,
        )}
      </ol>
    </div>
  );
}
