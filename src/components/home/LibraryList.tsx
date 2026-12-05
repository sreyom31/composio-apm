"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Target } from "@/lib/library";
import { cn } from "@/lib/utils";

export type LibraryStatus = "verified" | "generated" | "none";

export function LibraryList({ targets, status }: { targets: Target[]; status: Record<string, LibraryStatus> }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cats = useMemo(() => [...new Set(targets.map((t) => t.category))].sort(), [targets]);
  const shown = targets.filter((t) => (!cat || t.category === cat) && t.name.toLowerCase().includes(q.toLowerCase()));

  const generate = async (t: Target) => {
    setBusy(t.slug);
    setMsg(null);
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: t.name, slug: t.slug }) });
    const body = await res.json().catch(() => ({}));
    if (body.reportId) window.location.assign(`/r/${body.reportId}`);
    else if (body.runId) window.location.assign(`/investigate/${body.runId}`);
    else {
      setBusy(null);
      setMsg(body.error ?? "Couldn't start the investigation.");
    }
  };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search 100 apps" aria-label="Search apps" className="h-10 rounded-lg border border-zinc-300 px-3 text-sm sm:w-64" />
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setCat(null)} className={cn("rounded-full px-2.5 py-1 text-xs ring-1 ring-inset", !cat ? "bg-zinc-900 text-white ring-zinc-900" : "ring-zinc-300")}>All</button>
          {cats.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={cn("rounded-full px-2.5 py-1 text-xs ring-1 ring-inset", cat === c ? "bg-zinc-900 text-white ring-zinc-900" : "ring-zinc-300")}>
              {c}
            </button>
          ))}
        </div>
      </div>
      {msg && <p role="alert" className="mt-3 text-sm text-rose-700">{msg}</p>}
      <ul className="mt-4 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
        {shown.map((t) => {
          const st = status[t.slug] ?? "none";
          return (
            <li key={t.slug} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">{t.name}</p>
                <p className="text-xs text-zinc-500">
                  {t.category} · {t.managed ? "Composio-managed app available" : "Bring your own OAuth app"}
                </p>
              </div>
              {st === "none" ? (
                <button type="button" disabled={busy !== null} onClick={() => generate(t)} className="shrink-0 rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 disabled:opacity-60">
                  {busy === t.slug ? "Starting…" : "Generate guide"}
                </button>
              ) : (
                <Link href={`/apps/${t.slug}`} className={cn("shrink-0 rounded-md px-3 py-1.5 text-xs font-medium", st === "verified" ? "bg-violet-50 text-violet-900 ring-1 ring-violet-200" : "bg-zinc-100 text-zinc-800")}>
                  {st === "verified" ? "Verified guide" : "Generated guide"}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
