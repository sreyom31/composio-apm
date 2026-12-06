"use client";

import { useState } from "react";

export type GoalStatus = "matching" | "matched" | "closest" | "not-covered" | "limited" | "error";

/** The reader's own goal and how it was matched to the paths already researched (spec 6.2, 7.7). */
export type Goal = { text: string; status: GoalStatus; matchedTo?: string };

const link = "font-medium text-zinc-900 underline underline-offset-4 disabled:opacity-60";

/**
 * The line under the answer that says whose goal the route is for: the reader's, the one the guide was
 * written for, or our assumption. "Change" maps a new goal onto the researched paths with no new investigation.
 */
export function GoalLine({
  goal,
  writtenFor,
  assumption,
  onSubmit,
  onReinvestigate,
}: {
  goal: Goal | null;
  writtenFor?: string;
  assumption?: string;
  onSubmit: (text: string) => Promise<GoalStatus>;
  onReinvestigate: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [starting, setStarting] = useState(false);
  const busy = goal?.status === "matching";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (text.length < 3 || busy) return;
    const status = await onSubmit(text);
    if (status === "matched" || status === "closest") setOpen(false);
  };

  const statement = goal ? (
    <>
      Your goal: <span className="font-medium text-zinc-900">“{goal.text}”</span>
    </>
  ) : writtenFor ? (
    <>
      Written for the goal: <span className="font-medium text-zinc-900">“{writtenFor}”</span>
    </>
  ) : (
    assumption
  );

  return (
    <div className="mt-2 px-1 text-sm text-zinc-600" data-testid="goal-line">
      <p>
        {statement}{" "}
        {goal?.status === "matching" && <span role="status">Matching it to the paths in this guide…</span>}
        {goal?.status === "matched" && goal.matchedTo && <span role="status">Showing the path for: {goal.matchedTo}. </span>}
        {goal?.status === "closest" && goal.matchedTo && <span role="status">Closest path in this guide: {goal.matchedTo}. </span>}
        {!open && !busy && (
          <button
            type="button"
            onClick={() => {
              setDraft(goal?.text ?? writtenFor ?? "");
              setOpen(true);
            }}
            className={`${link} print:hidden`}
          >
            Change
          </button>
        )}
      </p>
      {goal?.status === "not-covered" && (
        <p role="status" className="mt-1 text-zinc-700">
          This guide&apos;s research doesn&apos;t cover that goal, so the route below is the default one.{" "}
          <button
            type="button"
            disabled={starting}
            onClick={async () => {
              setStarting(true);
              await onReinvestigate(goal.text);
              setStarting(false);
            }}
            className={`${link} print:hidden`}
          >
            {starting ? "Starting…" : "Re-investigate with this goal (about 4 min)"}
          </button>
        </p>
      )}
      {goal?.status === "limited" && <p role="status" className="mt-1 text-rose-700">Too many requests this hour. The route below is the default one; try again later.</p>}
      {goal?.status === "error" && <p role="status" className="mt-1 text-rose-700">Couldn&apos;t match your goal. The route below is the default one; try again.</p>}
      {open && (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center print:hidden">
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="e.g. post a message to a channel, read the inbox, create invoices"
            aria-label="What will your agent do in this app?"
            maxLength={500}
            className="h-9 flex-1 rounded-md border border-zinc-300 bg-white px-3 text-sm"
          />
          <button type="submit" disabled={busy || draft.trim().length < 3} className="h-9 rounded-md bg-zinc-900 px-3 text-sm font-medium text-white disabled:opacity-60">
            {busy ? "Updating…" : "Update route"}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="h-9 px-1 text-sm text-zinc-600 underline underline-offset-4">
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
