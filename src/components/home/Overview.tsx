import Link from "next/link";
import { formatDays } from "@/lib/report/format";
import type { LibraryStats } from "@/lib/report/stats";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Tile({ id, value, label }: { id: string; value: string | number; label: string }) {
  return (
    <div data-testid={id} className="rounded-xl border border-zinc-200 bg-white p-4">
      <p className="text-2xl font-semibold tracking-tight text-zinc-900">{value}</p>
      <p className="mt-0.5 text-sm text-zinc-600">{label}</p>
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="grid gap-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
          <span className="truncate text-zinc-700">{r.label}</span>
          <span className="h-2 rounded-full bg-zinc-100">
            <span className="block h-2 rounded-full bg-zinc-900" style={{ width: `${(r.count / max) * 100}%` }} />
          </span>
          <span className="text-right text-zinc-900 tabular-nums">{r.count}</span>
        </li>
      ))}
    </ul>
  );
}

/** The library in numbers: what most apps take, which ones wait longest, and what the guides rest on. */
export function Overview({ stats: s }: { stats: LibraryStats }) {
  const review = s.launch.filter((g) => g.key === "requires-review" || g.key === "partner-only").reduce((n, g) => n + g.count, 0);
  const longest = s.longestWaits[0];
  return (
    <div className="grid gap-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile id="stat-total" value={s.total} label="guides" />
        <Tile id="stat-today" value={s.startToday} label="start today, with no OAuth app to register" />
        <Tile id="stat-review" value={review} label="need a review or partner approval to launch" />
        <Tile id="stat-untimed" value={s.untimed} label="wait on a step nobody gives a timeline for" />
      </div>
      <p data-testid="finding" className="max-w-3xl text-lg leading-snug text-zinc-900">
        {s.startToday} of {s.total} apps can start today on Composio&apos;s app or with an API key. Launching under your own name is where the time goes: {review} of {s.total} need a review or partner approval first
        {longest ? `, and the longest stated wait is ${formatDays({ min: longest.minDays, max: longest.maxDays })} (${longest.name})` : ""}.
      </p>
      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="launch-h">
          <h2 id="launch-h" className="mb-3 text-sm font-medium text-zinc-900">
            To launch publicly
          </h2>
          <Bars rows={s.launch} />
        </section>
        <section aria-labelledby="ratings-h">
          <h2 id="ratings-h" className="mb-3 text-sm font-medium text-zinc-900">
            Ratings on your own app&apos;s road
          </h2>
          <Bars rows={s.ratings} />
        </section>
      </div>
      {s.longestWaits.length > 0 && (
        <section aria-labelledby="waits-h">
          <h2 id="waits-h" className="mb-1 text-sm font-medium text-zinc-900">
            Longest stated waits
          </h2>
          <ul>
            {s.longestWaits.map((w) => (
              <li key={w.id} className="border-t border-zinc-200 first:border-t-0">
                <Link href={`/r/${w.id}`} className="flex items-baseline justify-between gap-3 py-2 text-sm hover:bg-zinc-50">
                  <span className="font-medium text-zinc-900">{w.name}</span>
                  <span className="text-zinc-600">
                    {formatDays({ min: w.minDays, max: w.maxDays })}
                    {w.untimed > 0 && <span className="text-amber-800"> + {plural(w.untimed, "step")} with no set timeline</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="evidence-h">
        <h2 id="evidence-h" className="mb-2 text-sm font-medium text-zinc-900">
          What the guides rest on
        </h2>
        <ul className="flex flex-wrap gap-1.5 text-xs">
          <li className="rounded-full bg-violet-100 px-2.5 py-0.5 font-medium text-violet-900">{s.evidence.tested} tested by us</li>
          <li className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-900">{s.evidence.documented} from providers&apos; docs</li>
          <li className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-zinc-700">{s.evidence.community} from developer posts</li>
          <li className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-zinc-700">{plural(s.evidence.open, "open question")}</li>
          <li className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-zinc-700">{plural(s.evidence.unbacked, "statement")} we couldn&apos;t back up</li>
        </ul>
      </section>
      <p data-testid="overview-basis" className="text-xs text-zinc-500">
        Counted across {plural(s.total, "guide")}: {s.handChecked} checked by hand, the rest written by the agent and labelled by their evidence. Each guide counts on the path it opens on, so these numbers match its road.
      </p>
    </div>
  );
}
