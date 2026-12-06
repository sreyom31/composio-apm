"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Target } from "@/lib/library";
import { cn } from "@/lib/utils";

export type LibraryStatus = "verified" | "generated" | "none";

const CATEGORY_NAME: Record<string, string> = { crm: "CRM", hr: "HR", "dev-tools": "Dev tools" };
export const categoryName = (c: string) => CATEGORY_NAME[c] ?? c[0].toUpperCase() + c.slice(1);

const RANK: Record<LibraryStatus, number> = { verified: 0, generated: 1, none: 2 };

const chip = (on: boolean) => cn("rounded-full px-2.5 py-1 text-xs ring-1 ring-inset", on ? "bg-zinc-900 text-white ring-zinc-900" : "bg-white ring-zinc-300 hover:ring-zinc-500");

export function LibraryList({ targets, status }: { targets: Target[]; status: Record<string, LibraryStatus> }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [withGuide, setWithGuide] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const cats = useMemo(() => [...new Set(targets.map((t) => t.category))].sort((a, b) => categoryName(a).localeCompare(categoryName(b))), [targets]);
  const st = (t: Target) => status[t.slug] ?? "none";
  const guides = targets.filter((t) => st(t) !== "none").length;
  const shown = targets
    .filter((t) => (!cat || t.category === cat) && (!withGuide || st(t) !== "none") && t.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => RANK[st(a)] - RANK[st(b)]);

  const generate = async (t: Target) => {
    setBusy(t.slug);
    setMsg(null);
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: t.name, slug: t.slug }) });
    const body = await res.json().catch(() => ({}));
    if (body.reportId) window.location.assign(`/r/${body.reportId}`);
    else if (body.runId) window.location.assign(`/investigate/${body.runId}`);
    else {
      setBusy(null);
      setMsg(res.status === 429 ? "Too many investigations from you this hour. Try again later." : (body.error ?? "Couldn't start the investigation."));
    }
  };

  return (
    <div>
      <div className="flex flex-col gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${targets.length} apps`} aria-label="Search apps" className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm sm:w-72" />
        <div className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={withGuide} onClick={() => setWithGuide((w) => !w)} className={chip(withGuide)}>
            Has a guide
          </button>
          <span aria-hidden className="mx-1 w-px self-stretch bg-zinc-200" />
          <button type="button" aria-pressed={!cat} onClick={() => setCat(null)} className={chip(!cat)}>
            All
          </button>
          {cats.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={chip(cat === c)}>
              {categoryName(c)}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-zinc-500">
        {guides} with a guide · the rest can be generated now, in about 4 minutes each.
      </p>
      {msg && <p role="alert" className="mt-3 text-sm text-rose-700">{msg}</p>}
      <ul aria-label="Apps" className="mt-3 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
        {shown.map((t) => {
          const s = st(t);
          return (
            <li key={t.slug} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">{t.name}</p>
                <span className="block text-xs text-zinc-500">
                  {categoryName(t.category)} · {t.managed ? "Composio's managed app available" : "Needs your own OAuth app"}
                  {s === "verified" && <span className="text-violet-800"> · checked by hand</span>}
                </span>
              </div>
              {s === "none" ? (
                <button type="button" disabled={busy !== null} onClick={() => generate(t)} className="shrink-0 rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 disabled:opacity-60">
                  {busy === t.slug ? "Starting…" : "Generate · ~4 min"}
                </button>
              ) : (
                <Link href={`/apps/${t.slug}`} className="shrink-0 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800">
                  Open guide
                </Link>
              )}
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-4 py-6 text-sm text-zinc-500">No apps match. Try the search on the home page: any app can be investigated.</li>}
      </ul>
    </div>
  );
}
