import type { ReactNode } from "react";
import { formatDays, formatMinutes } from "@/lib/report/format";
import type { SourceRecord, Step } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { EvidenceChip } from "./EvidenceChip";

export function StepItem({
  step,
  index,
  sources,
  checkbox,
  isNext,
}: {
  step: Step;
  index: number;
  sources: SourceRecord[];
  checkbox?: ReactNode;
  isNext?: boolean;
}) {
  const agent = step.lane === "agent";
  return (
    <li className={cn("relative flex gap-3 rounded-lg border p-3", agent ? "border-sky-200 bg-sky-50/40" : "border-zinc-200 bg-white", isNext && "ring-2 ring-zinc-900")}>
      <div className="pt-0.5">{checkbox ?? <span className="text-sm text-zinc-400">{index + 1}</span>}</div>
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-zinc-900">{step.title}</span>
          <span className={cn("rounded px-1.5 py-px text-[11px] font-medium", agent ? "bg-sky-100 text-sky-900" : "bg-zinc-100 text-zinc-700")}>
            {agent ? "Agent can do" : "You take over"}
          </span>
          {isNext && <span className="rounded bg-zinc-900 px-1.5 py-px text-[11px] text-white">Next</span>}
        </div>
        <p className="mt-1 text-zinc-700">
          {step.why.text}
          <EvidenceChip claim={step.why} sources={sources} />
        </p>
        {!agent && step.humanReason && <p className="mt-1 text-zinc-500">Why you: {step.humanReason}</p>}
        {step.whatYoullSee && <p className="mt-1 text-zinc-500">What you&apos;ll see: {step.whatYoullSee}</p>}
        <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-zinc-500">
          <span>Hands-on: {formatMinutes(step.handsOnMinutes)}</span>
          {step.waitDays && <span>Waiting: {formatDays(step.waitDays)}</span>}
          {step.url && (
            <a href={step.url} target="_blank" rel="noreferrer" className="text-zinc-900 underline underline-offset-2">
              Open page
            </a>
          )}
        </p>
      </div>
    </li>
  );
}
