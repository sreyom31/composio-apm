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

/** "developer.todoist.com/api/v1/webhooks": the address without its scheme or file extension. */
function shortUrl(url: string): string {
  try {
    const u = new URL(url);
    return (u.hostname.replace(/^www\./, "") + u.pathname).replace(/\.(md|html?|txt)$/, "").replace(/\/$/, "");
  } catch {
    return url;
  }
}

/** First sentence and the rest, so a research note reads in one line and opens for the detail. */
function splitNote(text: string): [string, string] {
  const m = text.match(/^(.+?[.!?])\s+(\S[\s\S]*)$/);
  return m ? [m[1], m[2]] : [text, ""];
}

/** Research notes cite the pages they came from: findings, and warnings such as sources that disagree. */
const isNote = (e: RunEvent) => (e.type === "finding" || e.type === "warning") && Array.isArray((e.data as { sourceIds?: unknown } | undefined)?.sourceIds);

export function FeedItem({ e, hiddenOnSmall }: { e: RunEvent; hiddenOnSmall?: boolean }) {
  const data = (e.data ?? {}) as { url?: string };
  const li = cn("gap-2.5 text-sm", hiddenOnSmall ? "hidden lg:flex" : "flex");
  const dot = <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", DOT[e.type])} aria-hidden />;
  if (e.type === "source" && data.url) {
    // A page read is one link: its title, or its short address when the page had none.
    const label = /https?:\/\//.test(e.message) ? `Read ${shortUrl(data.url)}` : e.message;
    return (
      <li className={cn(li, "text-zinc-600")}>
        {dot}
        <a href={data.url} target="_blank" rel="noreferrer" className="block min-w-0 truncate hover:text-zinc-900 hover:underline">
          {label}
        </a>
      </li>
    );
  }
  if (isNote(e)) {
    const [first, rest] = splitNote(e.message);
    const tag = <span className="text-xs font-normal text-zinc-400"> · not checked yet</span>;
    const tone = e.type === "warning" ? "text-amber-900" : "text-zinc-900";
    return (
      <li className={li}>
        {dot}
        {rest ? (
          <details className="min-w-0">
            <summary className={cn("cursor-pointer break-words font-medium", tone)}>
              {first}
              {tag}
            </summary>
            <p className="mt-0.5 break-words text-zinc-600">{rest}</p>
          </details>
        ) : (
          <p className={cn("min-w-0 break-words font-medium", tone)}>
            {first}
            {tag}
          </p>
        )}
      </li>
    );
  }
  return (
    <li className={li}>
      {dot}
      <p className={cn("min-w-0 break-words", e.type === "warning" && "text-amber-900", e.type === "finding" && "font-medium text-zinc-900")}>{e.message}</p>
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
    // Stages show in the progress bar, and drafts in the guide itself: the log keeps what happened in between.
    if (e.type === "draft" || e.type === "stage") continue;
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
