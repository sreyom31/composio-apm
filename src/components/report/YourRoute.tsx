import type { ReactNode } from "react";
import type { Route } from "@/lib/report/route";
import { Section } from "./ui";

export function YourRoute({ route, changeIntent }: { route: Route; changeIntent?: ReactNode }) {
  return (
    <Section id="route" title="Your route">
      <div className="rounded-xl border border-zinc-900/10 bg-zinc-50 p-5">
        <p className="text-lg leading-snug font-medium text-zinc-900">{route.recommendation}</p>
        {route.assumption && (
          <p className="mt-2 text-sm text-zinc-600">
            {route.assumption} {changeIntent}
          </p>
        )}
        {route.caution && <p className="mt-2 text-sm text-amber-900">{route.caution}</p>}
        {route.keyQuestion && (
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
            <span className="font-medium">Answer this first:</span> {route.keyQuestion}
          </p>
        )}
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {route.firstBlocker && (
            <div>
              <dt className="text-zinc-500">First thing that blocks you</dt>
              <dd className="font-medium">{route.firstBlocker}</dd>
            </div>
          )}
          <div>
            <dt className="text-zinc-500">Next action</dt>
            <dd className="font-medium">
              {route.nextAction.url ? (
                <a href={route.nextAction.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  {route.nextAction.title}
                </a>
              ) : (
                route.nextAction.title
              )}
            </dd>
          </div>
        </dl>
        <p className="mt-4 flex gap-2 text-sm text-emerald-900">
          <span aria-hidden>✓</span>
          <span>{route.finishLine}</span>
        </p>
        {route.launchNote && <p className="mt-2 text-sm text-zinc-600">{route.launchNote}</p>}
      </div>
    </Section>
  );
}
