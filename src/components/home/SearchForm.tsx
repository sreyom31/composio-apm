"use client";

import { useState } from "react";

/** "Which app do your users need to connect?" plus the optional goal (spec 5.1). */
export function SearchForm({ autoFocus = true }: { autoFocus?: boolean }) {
  const [input, setInput] = useState("");
  const [intent, setIntent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-zinc-800">Which app do your users need to connect?</span>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            autoFocus={autoFocus}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setError(null);
            }}
            placeholder="Xero, notion.so, or a developer docs URL"
            className="h-12 flex-1 rounded-lg border border-zinc-300 bg-white px-4 text-base shadow-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
          />
          <button type="submit" disabled={busy} className="h-12 rounded-lg bg-zinc-900 px-6 text-base font-medium text-white hover:bg-zinc-800 disabled:opacity-60">
            {busy ? "Starting…" : "Get the guide"}
          </button>
        </div>
      </label>
      <label className="grid gap-1.5">
        <span className="text-sm text-zinc-600">What will your agent do in this app? <span className="text-zinc-400">(optional)</span></span>
        <input
          value={intent}
          onChange={(e) => setIntent(e.target.value)}
          placeholder="e.g. post a message to a channel, read the inbox, create invoices"
          className="h-10 rounded-lg border border-zinc-300 bg-white px-4 text-sm outline-none focus:border-zinc-900"
        />
        {/* Says what the field changes, so "optional" doesn't read as "pointless". */}
        <span className="text-xs text-zinc-500">This decides which permissions and reviews apply. Leave it empty and we&apos;ll assume the most common use.</span>
      </label>
      {error && <p className="text-sm text-rose-700" role="alert">{error}</p>}
      <p className="text-xs text-zinc-500">Apps with a guide open instantly, on the path that matches your goal. For a new app, an agent reads its developer docs live, in about 4 minutes, and you can watch it work.</p>
    </form>
  );
}
