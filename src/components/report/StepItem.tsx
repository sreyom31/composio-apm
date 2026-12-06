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

/**
 * One line per step: what, who, how long. The reason, the link and what you'll see open on click,
 * and the step the reader is on starts open.
 */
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
  return (
    <li className={cn("flex gap-3 px-4 py-2.5", isNext && "bg-zinc-50")}>
      <div className="w-4 shrink-0 pt-0.5 text-center">{checkbox ?? <span className="text-sm text-zinc-400">{index + 1}</span>}</div>
      <details open={isNext} className="group min-w-0 flex-1 text-sm">
        <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1 marker:hidden [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 font-medium text-zinc-900">
            {step.title}
            {isNext && <span className="ml-2 rounded bg-zinc-900 px-1.5 py-px align-middle text-[11px] font-normal text-white">Next</span>}
          </span>
          <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-500">
            {wait !== "none" && <span className="text-amber-800">{wait === "unknown" ? "+ a wait with no set timeline" : `+ ${wait} waiting`}</span>}
            <span>{formatMinutes(step.handsOnMinutes)}</span>
            <span className={cn("w-12 rounded px-1.5 py-px text-center font-medium", agent ? "bg-sky-100 text-sky-900" : "bg-zinc-100 text-zinc-700")}>{agent ? "Agent" : "You"}</span>
            <span aria-hidden className="text-zinc-400 transition-transform group-open:rotate-90">
              ›
            </span>
          </span>
        </summary>
        <div className="mt-1.5 grid gap-1.5 pb-1 text-zinc-700">
          <p>
            {step.why.text}
            <EvidenceChip claim={step.why} sources={sources} />
          </p>
          {!agent && step.humanReason && (
            <p className="text-zinc-600">
              <span className="text-zinc-500">Why you:</span> {step.humanReason}
            </p>
          )}
          {step.whatYoullSee && (
            <p className="text-zinc-600">
              <span className="text-zinc-500">What you&apos;ll see:</span> {step.whatYoullSee}
            </p>
          )}
          {step.url && (
            <a href={step.url} target="_blank" rel="noreferrer" className="w-fit text-zinc-900 underline underline-offset-2">
              Open on {hostOf(step.url)} ↗
            </a>
          )}
        </div>
      </details>
    </li>
  );
}
