"use client";

import { useState } from "react";

/** "Change" on the assumption line: maps a new goal onto the researched paths (spec 6.2, 7.7). */
export function ChangeIntent({ reportId, appName, slug, onChoices }: { reportId: string; appName: string; slug: string; onChoices: (choices: Record<string, string>) => void }) {
  const [open, setOpen] = useState(false);
  const [intent, setIntent] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "not-covered" | "error">("idle");

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="font-medium text-zinc-900 underline underline-offset-4 print:hidden">
        Change
      </button>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (intent.trim().length < 3) return;
    setState("busy");
    const res = await fetch(`/api/reports/${reportId}/intent`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ intent }) });
    const body = await res.json().catch(() => ({}));
    if (body.choices) {
      onChoices(body.choices);
      setOpen(false);
      setState("idle");
    } else setState(res.ok ? "not-covered" : "error");
  };

  const reinvestigate = async () => {
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: appName, slug, intent, force: true }) });
    const body = await res.json().catch(() => ({}));
    if (body.runId) window.location.assign(`/investigate/${body.runId}`);
  };

  return (
    <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center print:hidden">
      <input
        value={intent}
        onChange={(e) => setIntent(e.target.value)}
        placeholder="Read invoices and draft payment reminders"
        aria-label="What should your agent do for your users?"
        className="h-9 flex-1 rounded-md border border-zinc-300 bg-white px-3 text-sm"
      />
      <button type="submit" disabled={state === "busy"} className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white disabled:opacity-60">
        {state === "busy" ? "Updating…" : "Update route"}
      </button>
      {state === "not-covered" && (
        <span className="text-sm text-zinc-700">
          This research doesn&apos;t cover that goal.{" "}
          <button type="button" onClick={reinvestigate} className="underline">Re-investigate with this goal</button>
        </span>
      )}
      {state === "error" && <span className="text-sm text-rose-700">Couldn&apos;t update. Try again.</span>}
    </form>
  );
}
