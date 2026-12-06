import type { ReactNode } from "react";
import { formatDays, formatMinutes } from "@/lib/report/format";
import type { SourceRecord, Step } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { EvidenceChip } from "./EvidenceChip";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "page";
  }
}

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
  const wait = step.waitDays ? formatDays(step.waitDays) : "none";
  const details = (!agent && step.humanReason) || step.whatYoullSee;
  return (
    <li className={cn("flex gap-3 rounded-lg border bg-white p-3.5", isNext ? "border-zinc-900 ring-1 ring-zinc-900" : "border-zinc-200")}>
      <div className="pt-0.5">{checkbox ?? <span className="text-sm text-zinc-400">{index + 1}</span>}</div>
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-medium text-zinc-900">
            {step.title}
            {isNext && <span className="ml-2 rounded bg-zinc-900 px-1.5 py-px align-middle text-[11px] font-normal text-white">Next</span>}
          </p>
          <p className="flex shrink-0 items-center gap-2 text-xs text-zinc-500">
            <span className={cn("rounded px-1.5 py-px font-medium", agent ? "bg-sky-100 text-sky-900" : "bg-zinc-100 text-zinc-700")}>
              {agent ? "Agent can do" : "You take over"}
            </span>
            <span>{formatMinutes(step.handsOnMinutes)}</span>
            {wait !== "none" && <span className="text-amber-800">{wait === "unknown" ? "+ a wait with no set timeline" : `+ ${wait} waiting`}</span>}
          </p>
        </div>
        <p className="mt-1 text-zinc-700">
          {step.why.text}
          <EvidenceChip claim={step.why} sources={sources} />
        </p>
        {step.url && (
          <a href={step.url} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-zinc-900 underline underline-offset-2">
            Open on {hostOf(step.url)} ↗
          </a>
        )}
        {details && (
          <details open={isNext} className="mt-1.5 text-zinc-600">
            <summary className="cursor-pointer text-xs text-zinc-500">
              {[!agent && step.humanReason && "Why you", step.whatYoullSee && (agent || !step.humanReason ? "What you'll see" : "what you'll see")].filter(Boolean).join(", and ")}
            </summary>
            {!agent && step.humanReason && <p className="mt-1">Why you: {step.humanReason}</p>}
            {step.whatYoullSee && <p className="mt-1">{agent ? step.whatYoullSee : <>What you&apos;ll see: {step.whatYoullSee}</>}</p>}
          </details>
        )}
      </div>
    </li>
  );
}
