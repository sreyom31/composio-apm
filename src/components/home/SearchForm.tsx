"use client";

import { useId, useState } from "react";

/**
 * One input and one button. The goal is optional and opens on request; library app names are suggested
 * as you type, so a known app is one pick and Enter away from its guide.
 */
export function SearchForm({ autoFocus = true, suggestions = [] }: { autoFocus?: boolean; suggestions?: string[] }) {
  const [input, setInput] = useState("");
  const [intent, setIntent] = useState("");
  const [goalOpen, setGoalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const listId = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) {
      setError("Enter an app name or website.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/runs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: input.trim(), intent: intent.trim() || undefined }),
    });
    const body = await res.json().catch(() => ({}));
    // A guide that already exists opens at once; the goal is matched to its paths on the page, not re-researched.
    if (body.reportId) window.location.assign(`/r/${body.reportId}${intent.trim() ? `?goal=${encodeURIComponent(intent.trim())}` : ""}`);
    else if (body.runId) window.location.assign(`/investigate/${body.runId}`);
    else {
      setBusy(false);
      setError(body.error ?? "Couldn't start the investigation. Try again.");
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-2" noValidate>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          autoFocus={autoFocus}
          aria-label="Which app do your users need to connect?"
          list={listId}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          placeholder="Slack, xero.com, or a developer docs URL"
          className="h-12 w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-4 text-base shadow-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 sm:flex-1"
        />
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <button type="submit" disabled={busy} className="h-12 shrink-0 rounded-lg bg-zinc-900 px-6 text-base font-medium text-white hover:bg-zinc-800 disabled:opacity-60">
          {busy ? "Starting…" : "Get the guide"}
        </button>
      </div>
      {goalOpen && (
        <label className="grid gap-1">
          <span className="text-sm text-zinc-600">
            What will your agent do in this app? <span className="text-zinc-400">(optional; decides which permissions and reviews apply)</span>
          </span>
          <input
            autoFocus
            value={intent}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="Post a message to a channel"
            className="h-10 w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-4 text-sm outline-none focus:border-zinc-900"
          />
        </label>
      )}
      {error && (
        <p className="text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-zinc-500">
        <p>Guides open instantly. Any other app takes 2–5 min, and you can watch.</p>
        {!goalOpen && (
          <button type="button" onClick={() => setGoalOpen(true)} className="text-zinc-700 underline underline-offset-4 hover:text-zinc-900">
            + Add what your agent will do
          </button>
        )}
      </div>
    </form>
  );
}
