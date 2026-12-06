"use client";

import { useState } from "react";
import { formatDate } from "@/lib/report/format";
import { toMarkdown } from "@/lib/report/markdown";
import type { ReportVersion } from "@/lib/report/schema";

const btn = "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60";

export function ShareBar({ report, pathId, goal }: { report: ReportVersion; pathId: string; goal?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  // The goal travels with the path, so whoever opens the link sees what the route was chosen for.
  const shareUrl = () => `${window.location.origin}/r/${report.id}?path=${encodeURIComponent(pathId)}${goal ? `&goal=${encodeURIComponent(goal)}` : ""}`;
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(null), 1800);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={btn} onClick={async () => { await navigator.clipboard?.writeText(shareUrl()); flash("Link copied"); }}>
        Share
      </button>
      <button type="button" className={btn} onClick={async () => { await navigator.clipboard?.writeText(toMarkdown(report, pathId, shareUrl(), goal)); flash("Copied. Paste it into your coding agent or a ticket."); }}>
        Copy for your agent
      </button>
      {msg && <span role="status" className="text-sm text-zinc-600">{msg}</span>}
    </div>
  );
}

/** Starts a new paid, 4-minute investigation, so it lives in the footer, not next to Share. */
export function Reinvestigate({ report }: { report: ReportVersion }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-500">
      <span>Providers change their rules. This guide was written on {formatDate(report.createdAt)}.</span>
      <button
        type="button"
        disabled={busy}
        className="font-medium text-zinc-900 underline underline-offset-4 disabled:opacity-60"
        onClick={async () => {
          setBusy(true);
          const res = await fetch("/api/runs", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ input: report.app.name, slug: report.app.slug, intent: report.intent, force: true }),
          });
          const body = await res.json().catch(() => ({}));
          setBusy(false);
          if (body.runId) window.location.assign(`/investigate/${body.runId}`);
          else setMsg(res.status === 429 ? "Too many investigations from you this hour. Try again later." : "Couldn't start a new investigation.");
        }}
      >
        {busy ? "Starting…" : "Re-investigate now (about 4 min)"}
      </button>
      {msg && <span role="status">{msg}</span>}
    </div>
  );
}
