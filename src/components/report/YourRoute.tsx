import type { ReactNode } from "react";
import type { Path } from "@/lib/report/derive";
import type { Route } from "@/lib/report/route";
import { cn } from "@/lib/utils";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the page";
  }
}

/** Names the steps that wait on someone who gives no timeline, so "no set timeline" isn't left abstract. */
export function UntimedSteps({ path, className = "mt-2 text-sm text-zinc-600" }: { path: Path; className?: string }) {
  if (path.untimedSteps.length === 0) return null;
  return (
    <p className={className} data-testid="untimed-steps">
      No set timeline for: {path.untimedSteps.join("; ")}.
    </p>
  );
}

const TONE: Record<Route["verdict"]["tone"], { card: string; title: string; mark: string }> = {
  go: { card: "border-emerald-200 bg-emerald-50/70", title: "text-emerald-950", mark: "✓" },
  own: { card: "border-zinc-900/10 bg-zinc-50", title: "text-zinc-900", mark: "" },
  ask: { card: "border-amber-200 bg-amber-50/70", title: "text-amber-950", mark: "?" },
  blocked: { card: "border-rose-200 bg-rose-50/60", title: "text-rose-950", mark: "" },
};

/**
 * The answer in one glance: a headline of a few words, one supporting line, and the single thing to do
 * first. Everything a skimmer needs before deciding whether to read on.
 */
export function YourRoute({ route, goalLine, footer }: { route: Route; goalLine?: ReactNode; footer?: ReactNode }) {
  const v = route.verdict;
  const tone = TONE[v.tone];
  const next = route.nextAction;
  return (
    <section id="route" aria-labelledby="route-h" className="scroll-mt-6">
      <div data-testid="route-card" className={cn("rounded-xl border p-5 sm:p-6", tone.card)}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className={cn("flex items-baseline gap-2 text-xl leading-snug font-semibold tracking-tight sm:text-2xl", tone.title)}>
              {tone.mark && <span aria-hidden>{tone.mark}</span>}
              <h2 id="route-h">{v.title}</h2>
            </div>
            {v.detail && <p className="mt-1 text-sm text-zinc-700">{v.detail}</p>}
          </div>
          {next.url && (
            <a
              href={next.url}
              target="_blank"
              rel="noreferrer"
              data-testid="first-action"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white hover:bg-zinc-800 print:border print:border-zinc-400 print:bg-white print:text-zinc-900"
            >
              {next.cta ?? `Open ${hostOf(next.url)}`} ↗
            </a>
          )}
        </div>
        <div className="mt-4 grid gap-1 border-t border-zinc-900/10 pt-3 text-sm text-zinc-800">
          <p>
            <span className="font-medium text-zinc-900">Do this first: </span>
            {next.title}
          </p>
          <p className="text-zinc-600">{route.finishLine}</p>
        </div>
        {route.keyOption && <p className="mt-2 text-sm text-zinc-700">{route.keyOption}</p>}
        {route.caution && <p className="mt-2 text-sm text-amber-900">{route.caution}</p>}
      </div>
      {goalLine}
      {footer}
    </section>
  );
}
