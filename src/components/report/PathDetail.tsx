import type { ReactNode } from "react";
import { sumHandsOn, type Path } from "@/lib/report/derive";
import { formatMinutes } from "@/lib/report/format";
import type { SourceRecord, Step } from "@/lib/report/schema";
import { Section } from "./ui";
import { StepItem } from "./StepItem";

export type StepGroup = { id: string; label: string; steps: Step[] };

/** The path's steps in phases: what every path needs first, then one phase per requirement on this path. */
export function stepGroups(path: Path, baseSteps: Step[]): StepGroup[] {
  const groups: StepGroup[] = [];
  if (baseSteps.length) groups.push({ id: "base", label: "Build and connect the app", steps: baseSteps });
  for (const q of path.requirements) if (q.steps.length) groups.push({ id: q.id, label: q.name, steps: q.steps });
  return groups;
}

/** The steps as a checklist: one line each, grouped into phases, with the count of who does what. */
export function PathDetail({
  path,
  baseSteps,
  sources,
  renderCheckbox,
  nextStepId,
  doneIds = [],
  ownApp,
}: {
  path: Path;
  baseSteps: Step[];
  sources: SourceRecord[];
  renderCheckbox?: (step: Step) => ReactNode;
  nextStepId?: string;
  /** Steps the reader has ticked, for the "3 of 15 done" count. */
  doneIds?: string[];
  /** Set while Composio's app is the recommended start: these steps are for the reader's own app, later. */
  ownApp?: string;
}) {
  const groups = stepGroups(path, baseSteps);
  const agent = path.steps.filter((s) => s.lane === "agent").length;
  const done = path.steps.filter((s) => doneIds.includes(s.id)).length;
  let n = 0;
  return (
    <Section
      id="detail"
      title={ownApp ? `Steps for your own ${ownApp} app` : "Steps"}
      aside={
        <span className="text-sm text-zinc-500" data-testid="lanes">
          {renderCheckbox && `${done} of ${path.steps.length} done · `}You {path.steps.length - agent} · Agent {agent}
        </span>
      }
    >
      {ownApp && <p className="mb-2 text-sm text-zinc-600">You don&apos;t need these to start. They apply once you register your own {ownApp} app.</p>}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {groups.map((g) => (
          <div key={g.id} className="border-t border-zinc-200 first:border-t-0">
            <p className="flex items-baseline justify-between gap-3 bg-zinc-50 px-4 py-2 text-xs text-zinc-600">
              <span className="font-medium text-zinc-700">{g.label}</span>
              <span className="shrink-0">{formatMinutes(sumHandsOn(g.steps))}</span>
            </p>
            <ol className="divide-y divide-zinc-100">
              {g.steps.map((s) => (
                <StepItem key={s.id} step={s} index={n++} sources={sources} checkbox={renderCheckbox?.(s)} isNext={s.id === nextStepId} />
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Section>
  );
}
