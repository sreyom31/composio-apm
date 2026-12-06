import type { ReactNode } from "react";
import type { Path } from "@/lib/report/derive";
import { formatEffort } from "@/lib/report/format";
import { startsWithoutOwnApp, type CustomerNote, type Route } from "@/lib/report/route";
import type { SourceRecord } from "@/lib/report/schema";
import { EvidenceChip } from "./EvidenceChip";
import { DifficultyPill, Section } from "./ui";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the page";
  }
}

/** Names the steps that wait on someone who gives no timeline, so "no set timeline" isn't left abstract. */
export function UntimedSteps({ path, className = "mt-1 text-sm text-zinc-600" }: { path: Path; className?: string }) {
  if (path.untimedSteps.length === 0) return null;
  return (
    <p className={className} data-testid="untimed-steps">
      No set timeline for: {path.untimedSteps.join("; ")}.
    </p>
  );
}

function Effort({ path, unbacked }: { path: Path; unbacked: number }) {
  return (
    <>
      <p className="mt-1 text-sm text-zinc-700">{formatEffort(path.handsOn, path)}</p>
      <UntimedSteps path={path} />
      {/* The estimate is built from the steps that survived the fact-check; say so when some statements didn't. */}
      {unbacked > 0 && (
        <p className="mt-1 text-sm text-amber-900" data-testid="estimate-caveat">
          {unbacked} {unbacked === 1 ? "statement" : "statements"} couldn&apos;t be confirmed and {unbacked === 1 ? "was" : "were"} left out of this estimate.{" "}
          <a href="#unknowns" className="underline underline-offset-4">
            See {unbacked === 1 ? "it" : "them"} ↓
          </a>
        </p>
      )}
    </>
  );
}

export function YourRoute({
  route,
  path,
  appName,
  goalLine,
  notes = [],
  sources = [],
  corrections = 0,
  unbacked = 0,
  footer,
}: {
  route: Route;
  path?: Path;
  appName: string;
  /** Replaces the plain assumption line on the interactive page. */
  goalLine?: ReactNode;
  notes?: CustomerNote[];
  sources?: SourceRecord[];
  corrections?: number;
  /** Statements the fact-check removed from this guide. */
  unbacked?: number;
  footer?: ReactNode;
}) {
  const managed = startsWithoutOwnApp(route);
  const viaKey = route.case === "key";
  const next = route.nextAction;
  const action = next.url && (
    <a
      href={next.url}
      target="_blank"
      rel="noreferrer"
      data-testid="first-action"
      className="mt-2 inline-flex h-9 items-center rounded-md bg-zinc-900 px-3.5 text-sm font-medium text-white hover:bg-zinc-800 print:border print:border-zinc-400 print:bg-white print:text-zinc-900"
    >
      {next.cta ?? `Open ${hostOf(next.url)}`} ↗
    </a>
  );
  return (
    <Section id="route" title="Your route">
      <div data-testid="route-card" className="rounded-xl border border-zinc-900/10 bg-zinc-50 p-5 sm:p-6">
        <p className="text-lg leading-snug font-medium text-zinc-900 sm:text-xl">{route.recommendation}</p>
        {route.keyOption && <p className="mt-2 text-sm text-zinc-700">{route.keyOption}</p>}
        {goalLine ?? (route.assumption && <p className="mt-2 text-sm text-zinc-600">{route.assumption}</p>)}

        {path && (
          <div className={managed ? "mt-5 grid gap-3 sm:grid-cols-2" : "mt-5"}>
            {managed && (
              <div className="rounded-lg border border-zinc-900 bg-white p-4">
                <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{viaKey ? "Start now with an API key" : <>Start now with Composio&apos;s app</>}</p>
                <p className="mt-1 text-sm text-zinc-700">
                  <span className="font-medium text-zinc-900">About 10 min</span> · no OAuth app to register
                </p>
                {/* The first action lives in the option it belongs to, so the card has one button and one "first". */}
                <p className="mt-3 text-sm text-zinc-500">Do this first</p>
                <p className="text-sm font-medium text-zinc-900">{next.title}</p>
                {action}
              </div>
            )}
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <p className="flex items-center justify-between gap-2 text-xs font-medium tracking-wide text-zinc-500 uppercase">
                <span>{viaKey ? `Your own ${appName} OAuth app, if you ever need it` : managed ? `Your own ${appName} app, when you need it` : `Your ${appName} app`}</span>
                <span className="tracking-normal normal-case">
                  <DifficultyPill path={path} />
                </span>
              </p>
              <Effort path={path} unbacked={unbacked} />
              {managed && (
                <a href="#paths" className="mt-1 inline-block text-sm text-zinc-900 underline underline-offset-4">
                  Compare your options ↓
                </a>
              )}
            </div>
          </div>
        )}

        {route.caution && <p className="mt-4 text-sm text-amber-900">{route.caution}</p>}

        {notes.length > 0 && (
          <div data-testid="customer-notes" className="mt-5 rounded-lg border border-amber-200 bg-amber-50/60 p-4 text-sm">
            <p className="font-medium text-zinc-900">Before you promise this to a customer</p>
            <ul className="mt-1.5 grid list-disc gap-1.5 pl-5 text-zinc-800">
              {notes.map((n) => (
                <li key={n.text}>
                  {n.text}
                  {n.claim && <EvidenceChip claim={n.claim} sources={sources} />}
                </li>
              ))}
            </ul>
            {corrections > 0 && (
              <a href="#corrections" className="mt-2 inline-block text-zinc-900 underline underline-offset-4">
                What we tested, and where the agent was wrong ({corrections}) ↓
              </a>
            )}
          </div>
        )}

        {!(managed && path) && (
          <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-zinc-500">Do this first</p>
              <p className="font-medium text-zinc-900">{next.title}</p>
              {action}
            </div>
            {route.firstBlocker && (
              <div>
                <p className="text-zinc-500">First thing that could slow you down</p>
                <p className="font-medium text-zinc-900">{route.firstBlocker}</p>
              </div>
            )}
          </div>
        )}
        <p className="mt-4 flex gap-2 border-t border-zinc-200 pt-4 text-sm text-emerald-900">
          <span aria-hidden>✓</span>
          <span>{route.finishLine}</span>
        </p>
      </div>
      {footer && <div className="mt-3">{footer}</div>}
    </Section>
  );
}
