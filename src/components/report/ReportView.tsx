"use client";

import { useMemo, useState, type ReactNode } from "react";
import { computePaths, pathMatches, splitUnknowns, type Path } from "@/lib/report/derive";
import { chooseRoute, customerNotes, startsWithoutOwnApp } from "@/lib/report/route";
import type { ReportVersion, Step } from "@/lib/report/schema";
import { CorrectionsPanel } from "./CorrectionsPanel";
import { OpenQuestions, SourcesList } from "./EvidenceSection";
import { Header } from "./Header";
import { OutgrowPanel } from "./OutgrowPanel";
import { PathDetail } from "./PathDetail";
import { PathsCompared } from "./PathsCompared";
import { RegistrationSheet } from "./RegistrationSheet";
import { Road } from "./Road";
import { DifficultyPill } from "./ui";
import { WatchOuts } from "./WatchOuts";
import { WhereThisSits } from "./WhereThisSits";
import { YourRoute } from "./YourRoute";

export type ReportViewProps = {
  report: ReportVersion;
  pathId?: string;
  /** The option combination to show as chosen, when it lies on the path in `pathId` (a matched goal). */
  initialChoices?: Record<string, string>;
  onPathChange?: (pathId: string) => void;
  actions?: (ctx: { path: Path }) => ReactNode;
  /** Shown between the title and the answer (e.g. a pointer to the hand-checked guide). */
  notice?: ReactNode;
  goalLine?: ReactNode;
  footer?: ReactNode;
  renderCheckbox?: (step: Step, path: Path) => ReactNode;
  /** `optional` is true while the steps are for an own app the reader doesn't need yet. */
  nextStepId?: (path: Path, optional: boolean) => string | undefined;
  /** Ids of the steps the reader has ticked. */
  doneIds?: string[];
  draft?: boolean;
};

/** Options whose value is the same in every combination a path covers. */
function fixedChoices(path: Path): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(path.combos[0] ?? {})) if (path.combos.every((c) => c[k] === v)) out[k] = v;
  return out;
}

const FEE_QUESTION = /\b(fee|fees|cost|price|pricing|charge)\b/i;

/**
 * The guide, built for a skimmer. In reading order: the answer and its one action; the road to launch
 * for the chosen path; what to watch out for, one line each; the steps as a checklist; then the
 * reference material, folded. Sentences appear only when the reader opens something.
 */
export function ReportView({ report, pathId, initialChoices, onPathChange, actions, notice, goalLine, footer, renderCheckbox, nextStepId, doneIds, draft }: ReportViewProps) {
  const paths = useMemo(() => computePaths(report), [report]);
  const recommended = useMemo(() => chooseRoute(report), [report]);
  const goalPath = paths.find((p) => pathMatches(p, report.defaultChoices));
  const initial = paths.find((p) => p.id === pathId) ?? paths.find((p) => p.id === recommended.pathId) ?? paths[0];
  const [selectedId, setSelectedId] = useState(initial?.id);
  const [choices, setChoices] = useState<Record<string, string>>(() =>
    initial
      ? {
          ...initial.combos[0],
          ...(pathMatches(initial, report.defaultChoices) ? report.defaultChoices : {}),
          ...(initialChoices && pathMatches(initial, initialChoices) ? initialChoices : {}),
        }
      : {},
  );
  const path = paths.find((p) => p.id === selectedId) ?? paths[0];
  const route = useMemo(() => chooseRoute(report, path?.combos[0]), [report, path]);
  const managed = startsWithoutOwnApp(route);
  const notes = useMemo(() => customerNotes(report, route), [report, route]);
  const unbacked = useMemo(() => splitUnknowns(report.unknowns).unbacked.length, [report]);
  const app = report.app.name;

  const select = (id: string) => {
    const p = paths.find((x) => x.id === id);
    if (!p) return;
    setSelectedId(id);
    setChoices((c) => ({ ...c, ...fixedChoices(p) }));
    onPathChange?.(id);
  };
  const choose = (optionId: string, choiceId: string) => {
    const next = { ...choices, [optionId]: choiceId };
    const p = paths.find((x) => pathMatches(x, next)) ?? paths.find((x) => pathMatches(x, { [optionId]: choiceId }));
    setChoices(next);
    if (p) {
      setSelectedId(p.id);
      onPathChange?.(p.id);
    }
  };

  const hasCost = path?.requirements.some((r) => r.cost);
  const cost = hasCost ? "fees may apply" : report.unknowns.some((u) => FEE_QUESTION.test(u.question)) ? "no fees found (one fee question open)" : "no fees found";

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-5">
        <Header report={report} draft={draft} actions={path && actions?.({ path })} />
        {notice}
        <YourRoute route={route} goalLine={goalLine ?? (route.assumption && <p className="mt-2 px-1 text-sm text-zinc-600">{route.assumption}</p>)} />
      </div>
      {path && (
        <>
          <section id="road" aria-labelledby="road-h" className="scroll-mt-6">
            <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 id="road-h" className="text-lg font-semibold tracking-tight">
                {managed ? `Road to your own ${app} app` : "Road to launch"}
              </h2>
              <DifficultyPill path={path} />
            </div>
            <div className="grid gap-3">
              <PathsCompared
                options={report.options}
                choices={choices}
                paths={paths}
                selectedId={path.id}
                recommendedId={goalPath?.id ?? recommended.pathId}
                recommendedLabel={managed ? "Matches your goal" : "Recommended"}
                onChoose={choose}
                onSelect={select}
                moreOpen={Boolean(initialChoices)}
                keyQuestion={report.keyQuestion}
              />
              <Road route={route} path={path} appName={app} cost={cost} />
            </div>
          </section>
          <WatchOuts notes={notes} path={path} sources={report.sources} appName={app} unbacked={unbacked} corrections={report.corrections?.length ?? 0} />
          <PathDetail
            path={path}
            baseSteps={report.baseSteps}
            sources={report.sources}
            renderCheckbox={renderCheckbox ? (s) => renderCheckbox(s, path) : undefined}
            nextStepId={nextStepId?.(path, managed)}
            doneIds={doneIds}
            ownApp={managed ? app : undefined}
          />
        </>
      )}
      <section aria-labelledby="more-h">
        <h2 id="more-h" className="mb-3 text-lg font-semibold tracking-tight">
          Behind this guide
        </h2>
        <div className="grid gap-2">
          {report.corrections && report.corrections.length > 0 && <CorrectionsPanel corrections={report.corrections} />}
          <OpenQuestions report={report} />
          {route.case === "A" && <OutgrowPanel report={report} />}
          <WhereThisSits report={report} route={route} />
          <RegistrationSheet report={report} managed={managed} />
          <SourcesList report={report} />
        </div>
      </section>
      {footer && <footer className="border-t border-zinc-200 pt-4 print:hidden">{footer}</footer>}
    </article>
  );
}
