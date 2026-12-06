"use client";

import type { ReactNode } from "react";
import type { Path } from "@/lib/report/derive";
import { formatDays, formatMinutes } from "@/lib/report/format";
import type { Option } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { DifficultyPill, Section } from "./ui";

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

export function PathsCompared({
  title,
  intro,
  options,
  choices,
  paths,
  selectedId,
  recommendedId,
  recommendedLabel = "Recommended",
  onChoose,
  onSelect,
}: {
  title: string;
  intro?: ReactNode;
  options: Option[];
  choices: Record<string, string>;
  paths: Path[];
  selectedId: string;
  recommendedId: string;
  recommendedLabel?: string;
  onChoose: (optionId: string, choiceId: string) => void;
  onSelect: (pathId: string) => void;
}) {
  const asked = options.filter((o) => o.choices.length > 1);
  return (
    <Section id="paths" title={title}>
      {intro}
      {asked.length > 0 && (
        <div className="grid gap-4">
          {asked.map((o) => (
            <div key={o.id} role="group" aria-label={o.label}>
              <p className="mb-1.5 text-sm font-medium text-zinc-900">{o.label}</p>
              <div className="flex flex-wrap gap-2">
                {o.choices.map((c) => {
                  const on = choices[o.id] === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChoose(o.id, c.id)}
                      className={cn(
                        "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                        on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500",
                      )}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {paths.length > 1 ? (
        <div className="mt-5">
          <p className="mb-1.5 text-xs text-zinc-500">All {paths.length} paths side by side. Click one to see its steps.</p>
          <ul className="grid gap-2 sm:hidden">
            {paths.map((p) => {
              const selected = p.id === selectedId;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(p.id)}
                    aria-pressed={selected}
                    aria-label={`Show steps for ${p.label}`}
                    className={cn("w-full rounded-lg border p-3 text-left text-sm", selected ? "border-zinc-900 bg-zinc-900/[0.05]" : "border-zinc-200 bg-white")}
                  >
                    <span className="font-medium">
                      <PathName path={p} />
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-zinc-600">
                      <DifficultyPill d={p.difficulty} />
                      <span>{formatMinutes(p.handsOn)} of your time</span>
                      <span>· {formatDays(p.wait) === "none" ? "no waiting" : `${formatDays(p.wait)} waiting`}</span>
                    </span>
                    {p.id === recommendedId && <span className="mt-1.5 block w-fit rounded bg-zinc-900 px-1.5 py-px text-[11px] text-white">{recommendedLabel}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto rounded-lg border border-zinc-200 sm:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Path</th>
                  <th className="px-3 py-2 font-medium whitespace-nowrap">Your time</th>
                  <th className="px-3 py-2 font-medium">Waiting</th>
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
                      <td className="px-3 py-2.5 whitespace-nowrap">{formatDays(p.wait)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <DifficultyPill d={p.difficulty} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-zinc-600">This provider has one path: the rules don&apos;t change with who connects or what your agent does.</p>
      )}
    </Section>
  );
}
