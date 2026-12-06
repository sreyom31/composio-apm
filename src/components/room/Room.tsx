"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ReportView } from "@/components/report/ReportView";
import type { ReportVersion } from "@/lib/report/schema";
import type { RunEvent } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { Feed } from "./Feed";

const STAGES = [
  ["resolve", "Find the app"],
  ["composio", "Check Composio"],
  ["research", "Read the docs"],
  ["write", "Write the guide"],
  ["check", "Fact-check"],
  ["save", "Save"],
] as const;

/** "3:07 of about 4 min" */
export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s} of about 4 min`;
}

function Skeleton() {
  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6" aria-hidden>
      {[40, 120, 80, 160].map((h, i) => (
        <div key={i} className="animate-pulse rounded-xl bg-zinc-100" style={{ height: h }} />
      ))}
      <p className="text-sm text-zinc-500">The guide appears here as soon as the first draft is written.</p>
    </div>
  );
}

/** Live investigation: event feed on the left, the guide assembling on the right (spec 5.3). */
export function Room({ runId }: { runId: string }) {
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [draft, setDraft] = useState<ReportVersion | null>(null);
  const [ended, setEnded] = useState<{ type: "done" | "incomplete"; reportId?: string } | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [lost, setLost] = useState(false);
  const seen = useRef(new Set<number>());
  const startedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const es = new EventSource(`/api/runs/${runId}/events`);
    es.onmessage = (msg) => {
      const e = JSON.parse(msg.data) as RunEvent;
      if (seen.current.has(e.seq)) return;
      seen.current.add(e.seq);
      setEvents((prev) => [...prev, e].sort((a, b) => a.seq - b.seq));
      if (e.type === "draft" && e.data) setDraft(e.data as ReportVersion);
      if (e.type === "done" || e.type === "incomplete") {
        const reportId = (e.data as { reportId?: string } | undefined)?.reportId;
        setEnded({ type: e.type, reportId });
        es.close();
        if (e.type === "done" && reportId) window.location.replace(`/r/${reportId}`);
      }
    };
    es.onerror = async () => {
      // EventSource retries on its own; only give up when the run itself can't be found.
      if (es.readyState !== 2) return;
      const res = await fetch(`/api/runs/${runId}/events?from=0`, { method: "GET" }).catch(() => null);
      if (!res || res.status === 404) setLost(true);
      res?.body?.cancel().catch(() => undefined);
    };
    const close = () => es.close();
    window.addEventListener("pagehide", close);
    return () => {
      window.removeEventListener("pagehide", close);
      es.close();
    };
  }, [runId]);

  useEffect(() => {
    if (ended) return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [ended]);

  const status = (stage: string) => {
    const s = events.filter((e) => e.type === "stage" && (e.data as { stage?: string })?.stage === stage);
    if (s.some((e) => (e.data as { status?: string }).status === "end")) return "done";
    return s.length ? "active" : "pending";
  };
  const app = (events.find((e) => (e.data as { app?: { name: string; domain: string } })?.app)?.data as { app?: { name: string; domain: string } })?.app;

  const retry = async () => {
    setRetrying(true);
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ retryOf: runId }) });
    const body = await res.json().catch(() => ({}));
    if (body.runId) window.location.assign(`/investigate/${body.runId}`);
    else setRetrying(false);
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="border-b border-zinc-200 bg-zinc-50/60 p-5 lg:sticky lg:top-0 lg:h-screen lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-900">← OAuth Readiness</Link>
        <h1 className="mt-2 text-lg font-semibold">{app ? `Investigating ${app.name}` : "Starting the investigation"}</h1>
        {app && (
          <p className="text-xs text-zinc-500">
            {app.domain} · Not what you meant?{" "}
            <Link href="/" className="underline">Try the website URL instead</Link>.
          </p>
        )}
        <ol className="mt-4 flex flex-wrap gap-1.5" aria-label="Progress">
          {STAGES.map(([id, label]) => {
            const st = status(id);
            return (
              <li key={id} className={cn("rounded-full px-2 py-0.5 text-xs ring-1 ring-inset", st === "done" && "bg-zinc-900 text-white ring-zinc-900", st === "active" && !ended && "animate-pulse bg-white text-zinc-900 ring-zinc-900", st === "active" && ended && "bg-rose-50 text-rose-900 ring-rose-300", st === "pending" && "text-zinc-400 ring-zinc-200")}>
                {label}
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-xs text-zinc-500">{lost ? "Not found" : ended ? (ended.type === "done" ? "Finished. Opening your guide…" : "Stopped early") : formatElapsed(elapsed)}</p>
        {lost && (
          <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-3 text-sm">
            <p>We couldn&apos;t find this investigation. It may have expired.</p>
            <Link href="/" className="mt-1 inline-block underline">Start a new one</Link>
          </div>
        )}
        {ended?.type === "incomplete" && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
            <p>The investigation stopped early. We saved what we found.</p>
            <div className="mt-2 flex gap-2">
              {ended.reportId && <Link className="underline" href={`/r/${ended.reportId}`}>Open the partial guide</Link>}
              <button type="button" onClick={retry} disabled={retrying} className="underline">{retrying ? "Starting…" : "Retry"}</button>
            </div>
          </div>
        )}
        <div className="mt-5">
          <Feed events={events} />
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        {draft ? (
          <ReportView report={draft} draft />
        ) : ended?.type === "incomplete" || lost ? (
          <p className="mx-auto max-w-5xl px-4 py-12 text-sm text-zinc-600 sm:px-6">The investigation stopped before a first draft was written. Everything it found is in the feed.</p>
        ) : (
          <Skeleton />
        )}
      </main>
    </div>
  );
}
