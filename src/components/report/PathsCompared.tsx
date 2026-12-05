"use client";

import type { Path } from "@/lib/report/derive";
import { formatDays, formatMinutes } from "@/lib/report/format";
import { cn } from "@/lib/utils";
import { DifficultyPill, Section } from "./ui";

export function PathsCompared({
  paths,
  selectedId,
  recommendedId,
  title,
  recommendedLabel = "Recommended",
  onSelect,
}: {
  paths: Path[];
  selectedId: string;
  recommendedId: string;
  title: string;
  recommendedLabel?: string;
  onSelect?: (id: string) => void;
}) {
  return (
    <Section id="paths" title={title}>
      <ul className="grid gap-2 sm:hidden">
        {paths.map((p) => {
          const selected = p.id === selectedId;
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect?.(p.id)}
                aria-pressed={selected}
                className={cn("w-full rounded-lg border p-3 text-left text-sm", selected ? "border-zinc-900 bg-zinc-900/[0.04]" : "border-zinc-200")}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-medium">{p.label}</span>
                  <DifficultyPill d={p.difficulty} />
                </span>
                {p.id === recommendedId && (
                  <span className="mt-1 inline-block rounded bg-zinc-900 px-1.5 py-px text-[11px] text-white">{recommendedLabel}</span>
                )}
                <span className="mt-1 block text-zinc-600">
                  Hands-on {formatMinutes(p.handsOn)} · waiting {formatDays(p.wait)}
                </span>
                <span className="mt-0.5 block text-zinc-500">{p.blockers.length ? p.blockers.join(", ") : "Nothing blocks you"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto rounded-lg border border-zinc-200 sm:block">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-zinc-50 text-xs text-zinc-500">
            <tr>
              <th className="px-3 py-2 font-medium">Your situation</th>
              <th className="px-3 py-2 font-medium">Hands-on</th>
              <th className="px-3 py-2 font-medium">Waiting</th>
              <th className="px-3 py-2 font-medium">What blocks you</th>
              <th className="px-3 py-2 font-medium">
                <span className="sr-only">Difficulty</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paths.map((p) => {
              const selected = p.id === selectedId;
              return (
                <tr
                  key={p.id}
                  onClick={() => onSelect?.(p.id)}
                  aria-selected={selected}
                  className={cn("cursor-pointer border-t border-zinc-200 align-top", selected ? "bg-zinc-900/[0.04]" : "hover:bg-zinc-50")}
                >
                  <td className="px-3 py-2.5">
                    <button type="button" className="text-left font-medium" onClick={() => onSelect?.(p.id)}>
                      {selected && <span aria-hidden>▸ </span>}
                      {p.label}
                    </button>
                    {p.id === recommendedId && (
                      <span className="ml-2 rounded bg-zinc-900 px-1.5 py-px text-[11px] text-white">{recommendedLabel}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{formatMinutes(p.handsOn)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{formatDays(p.wait)}</td>
                  <td className="px-3 py-2.5 text-zinc-700">{p.blockers.length ? p.blockers.join(", ") : "Nothing"}</td>
                  <td className="px-3 py-2.5 text-right">
                    <DifficultyPill d={p.difficulty} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {paths.length === 1 && <p className="mt-2 text-sm text-zinc-600">This provider has one path: the rules don&apos;t change with audience or permissions.</p>}
    </Section>
  );
}
