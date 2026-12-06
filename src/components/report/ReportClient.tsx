"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { closestPath, computePaths } from "@/lib/report/derive";
import { formatDate } from "@/lib/report/format";
import { chooseRoute } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import { GoalLine, type Goal, type GoalStatus } from "./ChangeIntent";
import { GuideChanges, type ChangesSince } from "./GuideChanges";
import { ReportView } from "./ReportView";
import { Reinvestigate, ShareBar } from "./ShareBar";
import { useProgress } from "./useProgress";

/** A hand-checked guide for the same app, shown on guides the agent wrote alone. */
export type HandChecked = { id: string; checkedAt: string; corrections: number };

type Forced = { pathId: string; choices: Record<string, string> };

/** "Customers via the Marketplace · Post to a channel": who and what, the two options a goal decides. */
function describeChoices(report: ReportVersion, choices: Record<string, string>): string {
  return report.options
    .filter((o) => o.type !== "scale" && o.choices.length > 1)
    .map((o) => o.choices.find((c) => c.id === choices[o.id])?.label)
    .filter(Boolean)
    .join(" · ");
}

/** The interactive report page: path and goal in the URL, progress in the browser, share actions. */
export function ReportClient({ report, pathId, goal: givenGoal, handChecked, changes }: { report: ReportVersion; pathId?: string; goal?: string; handChecked?: HandChecked; changes?: ChangesSince }) {
  const paths = useMemo(() => computePaths(report), [report]);
  const defaultRoute = useMemo(() => chooseRoute(report), [report]);
  const pathGiven = Boolean(pathId && paths.some((p) => p.id === pathId));
  const initial = pathGiven ? pathId! : defaultRoute.pathId;
  const [current, setCurrent] = useState(initial);
  const [forced, setForced] = useState<Forced | null>(null);
  // A goal with a path already in the link was matched before it was shared; a goal alone still needs matching.
  const [goal, setGoal] = useState<Goal | null>(givenGoal ? { text: givenGoal, status: pathGiven ? "matched" : "matching" } : null);
  const progress = useProgress(report.id, current);
  // The goal to take along to the hand-checked guide, where it is matched to that guide's paths.
  const carried = goal?.text ?? report.intent;

  const setUrl = (id: string, goalText?: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("path", id);
    if (goalText) url.searchParams.set("goal", goalText);
    window.history.replaceState(null, "", url);
  };

  /** One small model call maps the goal onto this guide's options; no new research. */
  const matchGoal = useCallback(
    async (text: string): Promise<GoalStatus> => {
      let status: GoalStatus = "error";
      let matchedTo: string | undefined;
      try {
        const res = await fetch(`/api/reports/${report.id}/intent`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ intent: text }) });
        const body = await res.json().catch(() => ({}));
        const fit = body.choices ? closestPath(report, paths, body.choices) : null;
        if (fit) {
          status = fit.exact ? "matched" : "closest";
          matchedTo = describeChoices(report, fit.combo);
          setForced({ pathId: fit.path.id, choices: fit.combo });
          setCurrent(fit.path.id);
          setUrl(fit.path.id, text);
        } else status = res.status === 429 ? "limited" : res.ok ? "not-covered" : "error";
      } catch {
        status = "error";
      }
      setGoal({ text, status, matchedTo });
      return status;
    },
    [report, paths],
  );

  const started = useRef(false);
  useEffect(() => {
    if (!givenGoal || pathGiven || started.current) return;
    started.current = true;
    void matchGoal(givenGoal);
  }, [givenGoal, pathGiven, matchGoal]);

  const reinvestigate = async (text: string) => {
    const res = await fetch("/api/runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ input: report.app.name, slug: report.app.slug, intent: text, force: true }) });
    const body = await res.json().catch(() => ({}));
    if (body.runId) window.location.assign(`/investigate/${body.runId}`);
    else setGoal({ text, status: res.status === 429 ? "limited" : "error" });
  };

  return (
    <ReportView
      key={`${report.id}:${forced ? `${forced.pathId}:${Object.values(forced.choices).join(".")}` : ""}`}
      report={report}
      pathId={forced?.pathId ?? initial}
      initialChoices={forced?.choices}
      onPathChange={(id) => {
        setCurrent(id);
        setUrl(id, goal?.text);
      }}
      actions={() => <ShareBar report={report} pathId={current} goal={goal && goal.status !== "not-covered" ? goal.text : undefined} />}
      footer={<Reinvestigate report={report} />}
      notice={
        (handChecked || changes) && (
          <>
            {changes && <GuideChanges {...changes} />}
            {handChecked && (
          <p data-testid="hand-checked-notice" className="rounded-lg border border-violet-200 bg-violet-50/60 px-4 py-3 text-sm text-zinc-800">
            The agent wrote this guide on its own. We also checked {report.app.name} by hand on {formatDate(handChecked.checkedAt)}
            {handChecked.corrections > 0 && <> and corrected {handChecked.corrections} {handChecked.corrections === 1 ? "thing" : "things"} the agent got wrong, which this guide may repeat</>}
            .{" "}
            <Link href={`/r/${handChecked.id}${carried ? `?goal=${encodeURIComponent(carried)}` : ""}`} className="font-medium text-zinc-900 underline underline-offset-4">
              Open the hand-checked guide
            </Link>
          </p>
            )}
          </>
        )
      }
      goalLine={
        <GoalLine
          goal={goal}
          writtenFor={report.intent}
          assumption={defaultRoute.assumption}
          onSubmit={(text) => {
            setGoal({ text, status: "matching" });
            return matchGoal(text);
          }}
          onReinvestigate={reinvestigate}
        />
      }
      doneIds={progress.done}
      renderCheckbox={(s) => (
        <input
          type="checkbox"
          aria-label={`Done: ${s.title}`}
          checked={progress.done.includes(s.id)}
          onChange={() => progress.toggle(s.id)}
          className="size-4 accent-zinc-900"
        />
      )}
      // While Composio's app is the recommended start, the own-app steps are optional: no "Next" until one is ticked.
      nextStepId={(p, optional) => (optional && !p.steps.some((s) => progress.done.includes(s.id)) ? undefined : progress.nextStepId(p.steps))}
    />
  );
}
