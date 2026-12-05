"use client";

import { useState } from "react";
import { toMarkdown } from "@/lib/report/markdown";
import type { ReportVersion } from "@/lib/report/schema";

const btn = "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-60";

export function ShareBar({ report, pathId }: { report: ReportVersion; pathId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shareUrl = () => `${window.location.origin}/r/${report.id}?path=${encodeURIComponent(pathId)}`;
  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(null), 1800);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={btn} onClick={async () => { await navigator.clipboard?.writeText(shareUrl()); flash("Link copied"); }}>
        Share
      </button>
      <button type="button" className={btn} onClick={async () => { await navigator.clipboard?.writeText(toMarkdown(report, pathId, shareUrl())); flash("Markdown copied"); }}>
        Copy as markdown
      </button>
      <button
        type="button"
        className={btn}
        disabled={busy}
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
          else flash(res.status === 429 ? "Too many runs from you this hour. Try again later." : "Couldn't start a new investigation.");
        }}
      >
        Re-investigate
      </button>
      {msg && <span role="status" className="text-sm text-zinc-600">{msg}</span>}
    </div>
  );
}
