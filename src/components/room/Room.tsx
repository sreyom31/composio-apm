"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ReportView } from "@/components/report/ReportView";
import { pendingStops, RoadLine } from "@/components/report/Road";
import { YourRoute } from "@/components/report/YourRoute";
import { earlyRoute, startsWithoutOwnApp } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import type { RunEvent } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { Feed } from "./Feed";

const STAGES = [
  ["resolve", "Find the app", "Finding the app"],
  ["composio", "Check Composio", "Checking Composio"],
  ["research", "Read the docs", "Reading the docs"],
  ["write", "Write the guide", "Writing the guide"],
  ["check", "Fact-check", "Checking every quote"],
  ["save", "Save", "Saving"],
] as const;

/** "3:07 · runs take 2–5 min": the range real runs took (2 min 21 s to about 4 min 50 s), not one guess. */
export function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s} · runs take 2–5 min`;
}

type AppFound = { name: string; domain: string; devSite?: string };
type ComposioFound = { managed: "yes" | "no" | "unknown"; authSchemes?: string[] };

/**
 * The guide before it's written, laid out as the guide is: its header, its answer card and its road. What
 * the Composio check settles is filled in; the rest of the road shows as gaps. The draft fills in the same
 * places when it arrives, so the page doesn't change shape.
 */
function EarlyGuide({ app, composio }: { app?: AppFound; composio?: ComposioFound }) {
  const route = app && composio ? earlyRoute(app, composio) : undefined;
  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-5">
        {/* Laid out as the draft's header (title, then its row of evidence chips) so nothing jumps when it arrives. */}
        <header className="grid min-w-0 gap-3">
          <div>
            <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase">Guide being written</p>
            {app ? (
              <>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight">{app.name}</h1>
                <p className="mt-1 text-sm text-zinc-500">{app.domain}</p>
              </>
            ) : (
              <div aria-hidden className="mt-2 h-8 w-48 animate-pulse rounded bg-zinc-100" />
            )}
          </div>
          <ul className="flex flex-wrap gap-1.5 text-xs">
            <li className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-900">Draft not written yet</li>
          </ul>
        </header>
        {route ? (
          <div data-testid="early-answer">
            <YourRoute route={route} />
          </div>
        ) : (
          <div aria-hidden className="h-36 animate-pulse rounded-xl bg-zinc-100" />
        )}
      </div>
      {route && app && (
        <section aria-labelledby="road-h">
          <h2 id="road-h" className="mb-3 text-lg font-semibold tracking-tight">
            {startsWithoutOwnApp(route) ? `Road to your own ${app.name} app` : "Road to launch"}
          </h2>
          {/* Room for the path choices the draft adds above the road. */}
          <div aria-hidden className="mb-3 grid gap-2">
            <div className="h-3 w-28 rounded bg-zinc-100" />
            <div className="flex gap-1.5">
              <div className="h-8 w-24 rounded-md bg-zinc-100" />
              <div className="h-8 w-24 rounded-md bg-zinc-100" />
            </div>
            <div className="h-4 w-72 max-w-full rounded bg-zinc-100" />
          </div>
          <RoadLine stops={pendingStops(route, app.name)} />
        </section>
      )}
      <p className="text-sm text-zinc-500">Steps, watch-outs and sources appear here when the first draft is written.</p>
    </article>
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
  const [elapsed, setElapsed] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  // The log follows its newest line unless the reader has scrolled up to read something.
  const pinned = useRef(true);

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

  // The clock runs from the run's first event, so reloading the page doesn't restart it at 0:00.
  const firstAt = events[0]?.at;
  useEffect(() => {
    if (ended) return;
    const t0 = firstAt ? Date.parse(firstAt) : Date.now();
    const tick = () => setElapsed(Math.max(0, Math.round((Date.now() - t0) / 1000)));
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [ended, firstAt]);

  useEffect(() => {
    const el = log.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [events.length]);

  const status = (stage: string) => {
    const s = events.filter((e) => e.type === "stage" && (e.data as { stage?: string })?.stage === stage);
    if (s.some((e) => (e.data as { status?: string }).status === "end")) return "done";
    return s.length ? "active" : "pending";
  };
  const app = (events.find((e) => (e.data as { app?: AppFound })?.app)?.data as { app?: AppFound })?.app;
  const composio = (events.find((e) => (e.data as { composio?: ComposioFound })?.composio)?.data as { composio?: ComposioFound })?.composio;
  const current = [...STAGES].reverse().find(([id]) => status(id) !== "pending");
  const headline = lost ? "Not found" : ended ? (ended.type === "done" ? "Finished. Opening your guide…" : "Stopped early") : current ? current[2] : "Starting";

  const retry = async () => {
    setRetrying(true);
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ retryOf: runId }) });
    const body = await res.json().catch(() => ({}));
    if (body.runId) window.location.assign(`/investigate/${body.runId}`);
    else setRetrying(false);
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Phones: the status strip, then the guide, then the log. Wide screens: status and log in a fixed rail. */}
      <aside className="contents lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-80 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-200 lg:bg-zinc-50/60 lg:p-5">
        <div className="order-1 border-b border-zinc-200 bg-zinc-50/60 px-4 py-3 lg:border-0 lg:bg-transparent lg:p-0">
          <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-900">
            ← All guides
          </Link>
          <p className="mt-2 text-sm font-medium text-zinc-900" aria-live="polite">
            {headline}
          </p>
          {!lost && !ended && <p className="text-xs text-zinc-500">{formatElapsed(elapsed)}</p>}
          <ol className="mt-2 flex gap-1" aria-label="Progress">
            {STAGES.map(([id, label]) => {
              const st = status(id);
              return (
                <li key={id} title={label} className={cn("h-1 flex-1 rounded-full", st === "done" && "bg-zinc-900", st === "active" && !ended && "animate-pulse bg-zinc-500", st === "active" && ended && "bg-rose-400", st === "pending" && "bg-zinc-200")}>
                  <span className="sr-only">
                    {label}: {st === "done" ? "done" : st === "active" ? (ended ? "stopped" : "in progress") : "to do"}
                  </span>
                </li>
              );
            })}
          </ol>
          {app && (
            <p className="mt-2 text-xs text-zinc-500">
              {app.domain} ·{" "}
              <Link href="/" className="underline underline-offset-2">
                Wrong app? Try its website
              </Link>
            </p>
          )}
          {lost && (
            <div className="mt-3 rounded-lg border border-zinc-200 bg-white p-3 text-sm">
              <p>We couldn&apos;t find this investigation. It may have expired.</p>
              <Link href="/" className="mt-1 inline-block underline">
                Start a new one
              </Link>
            </div>
          )}
          {ended?.type === "incomplete" && (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              <p>The investigation stopped early. We saved what we found.</p>
              <div className="mt-2 flex gap-2">
                {ended.reportId && (
                  <Link className="underline" href={`/r/${ended.reportId}`}>
                    Open the partial guide
                  </Link>
                )}
                <button type="button" onClick={retry} disabled={retrying} className="underline">
                  {retrying ? "Starting…" : "Retry"}
                </button>
              </div>
            </div>
          )}
        </div>
        <div
          ref={log}
          data-testid="run-log"
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="order-3 border-t border-zinc-200 px-4 py-4 lg:mt-5 lg:-mr-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:border-0 lg:p-0 lg:pr-3"
        >
          <p className="mb-2 text-xs font-medium text-zinc-500 lg:hidden">What the agent did</p>
          <Feed events={events} />
        </div>
      </aside>
      <main className="order-2 min-w-0 flex-1 lg:order-none">
        {draft ? (
          <ReportView report={draft} draft />
        ) : ended?.type === "incomplete" || lost ? (
          <p className="mx-auto max-w-4xl px-4 py-12 text-sm text-zinc-600 sm:px-6">The investigation stopped before a first draft was written. Everything it found is in the log.</p>
        ) : (
          <EarlyGuide app={app} composio={composio} />
        )}
      </main>
    </div>
  );
}
