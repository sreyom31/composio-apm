"use client";

import type { Path } from "@/lib/report/derive";
import { formatMinutes, formatWait } from "@/lib/report/format";
import type { Option } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { DifficultyPill } from "./ui";

/** The choices that differ between paths, one per line. */
function PathName({ path }: { path: Path }) {
  const parts = path.label.split(" · ");
  return (
    <span className="block">
      {parts.map((p, i) => (
        <span key={i} className={cn("block", i > 0 && "text-zinc-600")}>
          {p}
        </span>
      ))}
    </span>
  );
}

function Choices({ option, chosen, onChoose }: { option: Option; chosen?: string; onChoose: (optionId: string, choiceId: string) => void }) {
  return (
    <div role="group" aria-label={option.label}>
      <p className="mb-1.5 text-xs text-zinc-500">{option.label}</p>
      <div className="flex flex-wrap gap-1.5">
        {option.choices.map((c) => {
          const on = chosen === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(option.id, c.id)}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-left text-sm transition-colors",
                on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500",
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Picks the path the road and the steps describe. The first question (who it's for) is always in view;
 * the finer questions and the side-by-side table sit behind one line that says what is currently chosen.
 */
export function PathsCompared({
  options,
  choices,
  paths,
  selectedId,
  recommendedId,
  recommendedLabel = "Recommended",
  onChoose,
  onSelect,
  moreOpen,
  keyQuestion,
}: {
  options: Option[];
  choices: Record<string, string>;
  paths: Path[];
  selectedId: string;
  recommendedId: string;
  recommendedLabel?: string;
  onChoose: (optionId: string, choiceId: string) => void;
  onSelect: (pathId: string) => void;
  /** Start with the finer questions open (a matched goal chose among them). */
  moreOpen?: boolean;
  /** The one question that changes the work most, shown with the finer options. */
  keyQuestion?: string;
}) {
  const asked = options.filter((o) => o.choices.length > 1);
  if (asked.length === 0 && paths.length <= 1) {
    return <p className="text-sm text-zinc-600">This provider has one path: the rules don&apos;t change with who connects or what your agent does.</p>;
  }
  const [first, ...rest] = asked;
  const chosenRest = rest.map((o) => o.choices.find((c) => c.id === choices[o.id])?.label).filter(Boolean);
  return (
    <div id="paths" className="grid scroll-mt-6 gap-3">
      {first && <Choices option={first} chosen={choices[first.id]} onChoose={onChoose} />}
      {(rest.length > 0 || paths.length > 1) && (
        <details open={moreOpen} className="group text-sm">
          <summary className="cursor-pointer list-none text-zinc-600 marker:hidden [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="mr-1.5 inline-block text-zinc-400 transition-transform group-open:rotate-90">
              ›
            </span>
            {chosenRest.length > 0 ? (
              <>
                <span className="text-zinc-900">{chosenRest.join(" · ")}</span> · <span className="underline underline-offset-4">Change, or compare all {paths.length} paths</span>
              </>
            ) : (
              <span className="underline underline-offset-4">Compare all {paths.length} paths</span>
            )}
          </summary>
          <div className="mt-3 grid gap-4">
            {keyQuestion && <p className="text-zinc-600">What decides the most: {keyQuestion}</p>}
            {rest.map((o) => (
              <Choices key={o.id} option={o} chosen={choices[o.id]} onChoose={onChoose} />
            ))}
            {paths.length > 1 && (
              <div className="overflow-x-auto rounded-lg border border-zinc-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 text-xs text-zinc-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Path</th>
                      <th className="px-3 py-2 font-medium whitespace-nowrap">Your time</th>
                      <th className="px-3 py-2 font-medium">Waiting</th>
                      <th className="px-3 py-2 font-medium">
                        <span className="sr-only">Rating</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paths.map((p) => {
                      const selected = p.id === selectedId;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => onSelect(p.id)}
                          aria-selected={selected}
                          className={cn("cursor-pointer border-t border-zinc-200 align-top", selected ? "bg-zinc-900/[0.05]" : "hover:bg-zinc-50")}
                        >
                          <td className="px-3 py-2.5">
                            <button type="button" className="text-left font-medium" onClick={() => onSelect(p.id)} aria-label={`Show steps for ${p.label}`}>
                              <PathName path={p} />
                            </button>
                            {p.id === recommendedId && <span className="mt-1 block w-fit rounded bg-zinc-900 px-1.5 py-px text-[11px] text-white">{recommendedLabel}</span>}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{formatMinutes(p.handsOn)}</td>
                          <td className="px-3 py-2.5">{formatWait(p)}</td>
                          <td className="px-3 py-2.5 text-right">
                            <DifficultyPill path={p} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
