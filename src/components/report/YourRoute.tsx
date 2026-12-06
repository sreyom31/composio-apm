import type { ReactNode } from "react";
import type { Path } from "@/lib/report/derive";
import { formatEffort } from "@/lib/report/format";
import { startsWithoutOwnApp, type Route } from "@/lib/report/route";
import { DifficultyPill, Section } from "./ui";

function Effort({ path }: { path: Path }) {
  return <p className="mt-1 text-sm text-zinc-700">{formatEffort(path.handsOn, path.wait)}</p>;
}

export function YourRoute({ route, path, appName, changeIntent, footer }: { route: Route; path?: Path; appName: string; changeIntent?: ReactNode; footer?: ReactNode }) {
  const managed = startsWithoutOwnApp(route);
  const viaKey = route.case === "key";
  const next = route.nextAction;
  return (
    <Section id="route" title="Your route">
      <div data-testid="route-card" className="rounded-xl border border-zinc-900/10 bg-zinc-50 p-5 sm:p-6">
        <p className="text-lg leading-snug font-medium text-zinc-900 sm:text-xl">{route.recommendation}</p>
        {route.keyOption && <p className="mt-2 text-sm text-zinc-700">{route.keyOption}</p>}
        {route.assumption && (
          <p className="mt-2 text-sm text-zinc-600">
            {route.assumption} {changeIntent}
          </p>
        )}

        {path && (
          <div className={managed ? "mt-5 grid gap-3 sm:grid-cols-2" : "mt-5"}>
            {managed && (
              <div className="rounded-lg border border-zinc-900 bg-white p-4">
                <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{viaKey ? "Start now with an API key" : <>Start now with Composio&apos;s app</>}</p>
                <p className="mt-1 text-sm text-zinc-700">
                  <span className="font-medium text-zinc-900">About 10 min</span> · no OAuth app to register
                </p>
              </div>
            )}
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <p className="flex items-center justify-between gap-2 text-xs font-medium tracking-wide text-zinc-500 uppercase">
                <span>{viaKey ? `Your own ${appName} OAuth app, if you ever need it` : managed ? `Your own ${appName} app, when you need it` : `Your ${appName} app`}</span>
                <span className="tracking-normal normal-case">
                  <DifficultyPill d={path.difficulty} />
                </span>
              </p>
              <Effort path={path} />
              {managed && (
                <a href="#paths" className="mt-1 inline-block text-sm text-zinc-900 underline underline-offset-4">
                  Compare your options ↓
                </a>
              )}
            </div>
          </div>
        )}

        {route.caution && <p className="mt-4 text-sm text-amber-900">{route.caution}</p>}

        <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-zinc-500">Do this first</p>
            <p className="font-medium text-zinc-900">
              {next.url ? (
                <a href={next.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  {next.title} ↗
                </a>
              ) : (
                next.title
              )}
            </p>
          </div>
          {route.firstBlocker && (
            <div>
              <p className="text-zinc-500">First thing that could slow you down</p>
              <p className="font-medium text-zinc-900">{route.firstBlocker}</p>
            </div>
          )}
        </div>
        <p className="mt-4 flex gap-2 border-t border-zinc-200 pt-4 text-sm text-emerald-900">
          <span aria-hidden>✓</span>
          <span>{route.finishLine}</span>
        </p>
      </div>
      {footer && <div className="mt-3">{footer}</div>}
    </Section>
  );
}
