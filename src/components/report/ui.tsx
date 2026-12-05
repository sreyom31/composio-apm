import type { ReactNode } from "react";
import type { Difficulty } from "@/lib/report/derive";
import { DIFFICULTY_LABEL } from "@/lib/report/format";
import type { Label } from "@/lib/report/schema";
import { cn } from "@/lib/utils";

export function Section({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={cn("scroll-mt-6", className)}>
      <h2 id={`${id}-h`} className="mb-3 text-lg font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

const DIFF_STYLE: Record<Difficulty, string> = {
  easy: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  moderate: "bg-amber-50 text-amber-800 ring-amber-200",
  hard: "bg-rose-50 text-rose-800 ring-rose-200",
  blocked: "bg-red-100 text-red-900 ring-red-300",
  unclear: "bg-zinc-100 text-zinc-700 ring-zinc-300",
};

export function DifficultyPill({ d }: { d: Difficulty }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", DIFF_STYLE[d])}>
      {DIFFICULTY_LABEL[d]}
    </span>
  );
}

export const LABEL_TEXT: Record<Label, string> = {
  tested: "Tested",
  documented: "Documented",
  community: "Community-reported",
  unverified: "Unverified",
};

export const LABEL_STYLE: Record<Label, string> = {
  tested: "bg-violet-50 text-violet-800 ring-violet-200",
  documented: "bg-sky-50 text-sky-800 ring-sky-200",
  community: "bg-white text-zinc-700 ring-zinc-300",
  unverified: "bg-zinc-50 text-zinc-500 ring-zinc-200 ring-dashed",
};
