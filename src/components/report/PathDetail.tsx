import type { ReactNode } from "react";
import type { Path } from "@/lib/report/derive";
import { formatDays, formatMinutes, formatWait } from "@/lib/report/format";
import type { SourceRecord, Step } from "@/lib/report/schema";
import { DifficultyPill, Section } from "./ui";
import { StepItem } from "./StepItem";
import { UntimedSteps } from "./YourRoute";

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-zinc-50 p-3">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-0.5 text-base font-semibold">{value}</p>
    </div>
  );
}

function Timeline({ steps, startFirst }: { steps: Step[]; startFirst: boolean }) {
  const waits = steps.filter((s) => s.waitDays && s.waitDays !== "unknown" && s.waitDays.max > 0);
  if (!waits.length) return null;
  const total = waits.reduce((n, s) => n + (s.waitDays as { max: number }).max, 0);
  const first = waits[0];
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs text-zinc-500">Waiting on the provider, in order</p>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100">
        {waits.map((s, i) => {
          const max = (s.waitDays as { max: number }).max;
          return (
            <div
              key={s.id}
              title={`${s.title}: ${formatDays(s.waitDays!)}`}
              style={{ width: `${Math.max(4, (max / total) * 100)}%` }}
              className={i % 2 ? "bg-amber-300" : "bg-amber-500"}
            />
          );
        })}
      </div>
      <ol className="mt-2 grid gap-1 text-xs text-zinc-700 sm:grid-cols-2">
        {waits.map((s, i) => (
          <li key={s.id} className="flex items-center gap-2">
            <span className={`inline-block size-2 shrink-0 rounded-full ${i % 2 ? "bg-amber-300" : "bg-amber-500"}`} />
            <span className="truncate">{s.title}</span>
            <span className="ml-auto shrink-0 text-zinc-500">{formatDays(s.waitDays!)}</span>
          </li>
        ))}
      </ol>
      {startFirst && <p className="mt-1.5 text-xs text-zinc-600">Start first: {first.title}. Everything after it waits on it.</p>}
    </div>
  );
}

export function PathDetail({
  path,
  sources,
  feeQuestionOpen,
  renderCheckbox,
  nextStepId,
  ownApp,
}: {
  path: Path;
  sources: SourceRecord[];
  feeQuestionOpen?: boolean;
  renderCheckbox?: (step: Step) => ReactNode;
  nextStepId?: string;
  /** Set while Composio's app is the recommended start: these steps are for the reader's own app, later. */
  ownApp?: string;
}) {
  const hasCost = path.requirements.some((r) => r.cost);
  const agentSteps = path.steps.filter((s) => s.lane === "agent").length;
  const name = path.label === "Any use" ? "" : path.label;
  return (
    <Section
      id="detail"
      title={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            Steps{ownApp && ` for your own ${ownApp} app`}
            {name && <span className="font-normal text-zinc-600">: {name}</span>}
          </span>
          <DifficultyPill path={path} />
        </span>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Your time (our estimate)" value={formatMinutes(path.handsOn)} />
        <Tile label="Waiting on the provider" value={formatWait(path)} />
        <Tile label="Cost" value={hasCost ? "Fees may apply" : feeQuestionOpen ? "No fees found (one fee question open)" : "No fees found"} />
        <Tile label="An agent can do" value={`${agentSteps} of ${path.steps.length} steps`} />
      </div>
      {ownApp && <p className="mt-3 text-sm text-zinc-600">You don&apos;t need these to start. They apply once you register your own {ownApp} app.</p>}
      <UntimedSteps path={path} className="mt-2 text-sm text-zinc-600" />
      {/* One "first" at a time: while the route's first action is Composio's app, this section names none. */}
      <Timeline steps={path.steps} startFirst={!ownApp} />
      <ol className="mt-4 grid gap-2">
        {path.steps.map((s, i) => (
          <StepItem key={s.id} step={s} index={i} sources={sources} checkbox={renderCheckbox?.(s)} isNext={s.id === nextStepId} />
        ))}
      </ol>
    </Section>
  );
}
