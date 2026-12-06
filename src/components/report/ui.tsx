import type { ReactNode } from "react";
import type { Difficulty } from "@/lib/report/derive";
import { ratingOf } from "@/lib/report/format";
import type { Label } from "@/lib/report/schema";
import { cn } from "@/lib/utils";

/** A page section. `aside` sits beside the heading (a count, a rating) without becoming part of its name. */
export function Section({ id, title, aside, children, className }: { id: string; title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={cn("scroll-mt-6", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={`${id}-h`} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Reference material: closed by default, one line that says what's inside. */
export function Disclosure({ id, title, hint, children, open }: { id: string; title: string; hint?: string; children: ReactNode; open?: boolean }) {
  return (
    // min-w-0: as a grid item it must be allowed to shrink, or wide content inside stretches the whole page.
    <details id={id} open={open} className="group min-w-0 scroll-mt-6 rounded-lg border border-zinc-200 bg-white">
      <summary className="flex cursor-pointer list-none items-baseline gap-2 px-4 py-3 text-sm marker:hidden [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="inline-block w-3 text-zinc-400 transition-transform group-open:rotate-90">
          ›
        </span>
        <span className="font-medium text-zinc-900">{title}</span>
        {hint && <span className="text-zinc-500">{hint}</span>}
      </summary>
      <div className="border-t border-zinc-200 px-4 py-4">{children}</div>
    </details>
  );
}

const DIFF_STYLE: Record<Difficulty, string> = {
  easy: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  moderate: "bg-amber-50 text-amber-800 ring-amber-200",
  hard: "bg-rose-50 text-rose-800 ring-rose-200",
  blocked: "bg-red-100 text-red-900 ring-red-300",
  unclear: "bg-zinc-100 text-zinc-700 ring-zinc-300",
};

/** The rating of a path, named by its cause; hover explains it. */
export function DifficultyPill({ path }: { path: { difficulty: Difficulty; waitKnown: { min: number; max: number } } }) {
  const rating = ratingOf(path);
  return (
    <span title={rating.meaning} className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", DIFF_STYLE[path.difficulty])}>
      {rating.label}
    </span>
  );
}

export const LABEL_TEXT: Record<Label, string> = {
  tested: "Tested",
  documented: "Documented",
  community: "Community-reported",
  unverified: "Unverified",
};

export const LABEL_MEANING: Record<Label, string> = {
  tested: "we did this ourselves and saw the result",
  documented: "the provider's docs say so; we checked the quote word for word",
  community: "from dated developer posts, not official docs",
  unverified: "our reading of the docs, with no quote behind it yet",
};

/** Quiet text labels: colour on the word only, a dotted underline to show they open. */
export const LABEL_STYLE: Record<Label, string> = {
  tested: "text-violet-700 decoration-violet-300",
  documented: "text-sky-700 decoration-sky-300",
  community: "text-zinc-600 decoration-zinc-300",
  unverified: "text-zinc-400 decoration-zinc-300",
};

export function LabelLegend() {
  return (
    <dl data-testid="label-legend" className="grid gap-1 text-xs text-zinc-600 sm:grid-cols-2">
      {(Object.keys(LABEL_TEXT) as Label[]).map((l) => (
        <div key={l}>
          <dt className={cn("inline font-medium", LABEL_STYLE[l])}>{LABEL_TEXT[l]}</dt>
          <dd className="inline">: {LABEL_MEANING[l]}</dd>
        </div>
      ))}
    </dl>
  );
}
