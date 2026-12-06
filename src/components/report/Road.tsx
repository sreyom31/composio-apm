import type { ReactNode } from "react";
import type { Path } from "@/lib/report/derive";
import { formatDays, formatMinutes } from "@/lib/report/format";
import { startsWithoutOwnApp, type Route } from "@/lib/report/route";
import { cn } from "@/lib/utils";
import { UntimedSteps } from "./YourRoute";

/** `pending`: not known yet (the live investigation); the value shows as a gap until the guide fills it. */
type Stop = { label: string; value: string; sub: ReactNode; dot: string; warn?: boolean; pending?: boolean };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

const ARRIVAL: Record<Path["status"], string> = {
  "self-serve": "Live",
  "requires-review": "Approved and live",
  "partner-only": "Partner approval",
  "api-keys-only": "Not available",
  "no-public-api": "Not available",
  unconfirmed: "Not confirmed",
};

/** The stops on the way to launch for one path: what you can do today, your work, the waiting, and arrival. */
export function roadStops(route: Route, path: Path, appName: string): Stop[] {
  const stops: Stop[] = [];
  if (startsWithoutOwnApp(route)) {
    stops.push({ label: "Today", value: "10 min", sub: route.case === "key" ? "With an API key" : "On Composio's app", dot: "bg-emerald-500" });
  }
  const agent = path.steps.filter((s) => s.lane === "agent").length;
  const work = formatMinutes(path.handsOn);
  stops.push({
    label: "Your work",
    value: work === "unknown" ? "Not estimated" : work === "none" ? "None" : cap(work),
    sub: `${plural(path.steps.length, "step")} · agent can do ${agent}`,
    dot: "bg-zinc-900",
  });
  const known = path.waitKnown.max > 0;
  stops.push({
    label: `Waiting on ${appName}`,
    value: known ? cap(formatDays(path.waitKnown)) : path.waitOpen > 0 ? "No set timeline" : "None",
    sub: path.waitOpen > 0 ? (known ? `+ ${plural(path.waitOpen, "step")} with no set timeline` : `${plural(path.waitOpen, "step")} ${path.waitOpen === 1 ? "waits" : "wait"} on someone else`) : "No review on this path",
    dot: known || path.waitOpen > 0 ? "bg-amber-500" : "bg-zinc-300",
    warn: path.waitOpen > 0,
  });
  const reqs = path.requirements.length;
  stops.push({
    label: "Arrival",
    value: ARRIVAL[path.status],
    sub: reqs > 0 ? `${plural(reqs, "requirement")} on this path` : "Nothing else to meet",
    dot: "border-2 border-zinc-400 bg-white",
  });
  return stops;
}

/**
 * The stops a live investigation can show before the guide is written: "Today" once Composio's check says
 * there's an app or key to start on, and the rest as gaps that fill in when the draft arrives.
 */
export function pendingStops(route: Route, appName: string): Stop[] {
  const gap = (label: string, dot: string): Stop => ({ label, value: "", sub: "Reading the docs", dot, pending: true });
  return [
    ...(startsWithoutOwnApp(route) ? [{ label: "Today", value: "10 min", sub: route.case === "key" ? "With an API key" : "On Composio's app", dot: "bg-emerald-500" }] : []),
    gap("Your work", "bg-zinc-900"),
    gap(`Waiting on ${appName}`, "bg-zinc-300"),
    gap("Arrival", "border-2 border-zinc-400 bg-white"),
  ];
}

/**
 * The whole journey on one line: time today, your hands-on work, the provider's wait, and arrival.
 * It answers "how long, how hard, and who does what" without a sentence.
 */
export function Road({ route, path, appName, cost, notes = true }: { route: Route; path: Path; appName: string; cost?: string; notes?: boolean }) {
  return (
    <RoadLine stops={roadStops(route, path, appName)}>
      {notes && (cost || path.untimedSteps.length > 0) && (
        <div className="mt-4 grid gap-1 border-t border-zinc-100 pt-3 text-xs text-zinc-600">
          <UntimedSteps path={path} className="" />
          {cost && <p>Cost: {cost}</p>}
        </div>
      )}
    </RoadLine>
  );
}

/** The road's look, for a finished guide's stops or a live investigation's partly known ones. */
export function RoadLine({ stops, children }: { stops: Stop[]; children?: ReactNode }) {
  return (
    <div data-testid="road" className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
      <ol className={cn("relative grid gap-y-5", stops.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-3")}>
        <li aria-hidden className="pointer-events-none absolute top-[6px] right-2 left-2 hidden h-0.5 bg-zinc-200 sm:block" />
        {stops.map((s) => (
          <li key={s.label} className="relative min-w-0 pr-3">
            <span aria-hidden className={cn("block size-3.5 rounded-full", s.dot)} />
            <p className="mt-2 text-xs text-zinc-500">{s.label}</p>
            {s.pending ? (
              <p data-testid="pending-stop" className="my-1 h-5 w-20 animate-pulse rounded bg-zinc-100" aria-label="Not known yet" />
            ) : (
              <p className="text-lg leading-tight font-semibold tracking-tight text-zinc-900">{s.value}</p>
            )}
            <p className={cn("mt-0.5 text-xs", s.warn ? "text-amber-800" : s.pending ? "text-zinc-400" : "text-zinc-500")}>{s.sub}</p>
          </li>
        ))}
      </ol>
      {children}
    </div>
  );
}
