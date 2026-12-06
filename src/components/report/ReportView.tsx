"use client";

import { useMemo, useState, type ReactNode } from "react";
import { computePaths, pathMatches, splitUnknowns, type Path } from "@/lib/report/derive";
import { chooseRoute, customerNotes, startsWithoutOwnApp } from "@/lib/report/route";
import type { ReportVersion, Step } from "@/lib/report/schema";
import { BlockersPlaybook } from "./BlockersPlaybook";
import { CorrectionsPanel } from "./CorrectionsPanel";
import { OpenQuestions, SourcesList } from "./EvidenceSection";
import { Header, TrustLine } from "./Header";
import { OutgrowPanel } from "./OutgrowPanel";
import { PathDetail } from "./PathDetail";
import { PathsCompared } from "./PathsCompared";
import { RegistrationSheet } from "./RegistrationSheet";
import { WhereThisSits } from "./WhereThisSits";
import { YourRoute } from "./YourRoute";

export type ReportViewProps = {
  report: ReportVersion;
  pathId?: string;
  /** The option combination to show as chosen, when it lies on the path in `pathId` (a matched goal). */
  initialChoices?: Record<string, string>;
  onPathChange?: (pathId: string) => void;
  actions?: (ctx: { path: Path }) => ReactNode;
  /** Shown between the title and the route (e.g. a pointer to the hand-checked guide). */
  notice?: ReactNode;
  goalLine?: ReactNode;
  footer?: ReactNode;
  renderCheckbox?: (step: Step, path: Path) => ReactNode;
  /** `optional` is true while the steps are for an own app the reader doesn't need yet. */
  nextStepId?: (path: Path, optional: boolean) => string | undefined;
  draft?: boolean;
};

/** Options whose value is the same in every combination a path covers. */
function fixedChoices(path: Path): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(path.combos[0] ?? {})) if (path.combos.every((c) => c[k] === v)) out[k] = v;
  return out;
}

const FEE_QUESTION = /\b(fee|fees|cost|price|pricing|charge)\b/i;

export function ReportView({ report, pathId, initialChoices, onPathChange, actions, notice, goalLine, footer, renderCheckbox, nextStepId, draft }: ReportViewProps) {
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

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-5">
        <Header report={report} draft={draft} actions={path && actions?.({ path })} />
        {notice}
        <YourRoute
          route={route}
          // The same path as the page title and the steps below, so one page never shows two estimates.
          path={path}
          appName={app}
          goalLine={goalLine}
          notes={notes}
          sources={report.sources}
          corrections={report.corrections?.length ?? 0}
          unbacked={unbacked}
          footer={<TrustLine report={report} draft={draft} />}
        />
      </div>
      {path && (
        <>
          <PathsCompared
            title={managed ? `Your own ${app} app` : "Your situation"}
            intro={
              <>
                {route.case === "A" && <OutgrowPanel report={report} />}
                <p className="mb-4 text-sm text-zinc-600">
                  {managed ? `If you register your own ${app} app, the work depends on your answers below.` : "The work depends on your answers below."}
                  {report.keyQuestion && <> The one that matters most: {report.keyQuestion}</>}
                </p>
              </>
            }
            options={report.options}
            choices={choices}
            paths={paths}
            selectedId={path.id}
            recommendedId={goalPath?.id ?? recommended.pathId}
            recommendedLabel={managed ? "Matches your goal" : "Recommended"}
            onChoose={choose}
            onSelect={select}
          />
          <PathDetail
            path={path}
            sources={report.sources}
            feeQuestionOpen={report.unknowns.some((u) => FEE_QUESTION.test(u.question))}
            renderCheckbox={renderCheckbox ? (s) => renderCheckbox(s, path) : undefined}
            nextStepId={nextStepId?.(path, managed)}
            ownApp={managed ? app : undefined}
          />
          <BlockersPlaybook requirements={path.requirements} sources={report.sources} unbacked={unbacked} />
        </>
      )}
      <OpenQuestions report={report} />
      {report.corrections && report.corrections.length > 0 && <CorrectionsPanel corrections={report.corrections} />}
      <div className="grid gap-2">
        <WhereThisSits report={report} route={route} />
        <RegistrationSheet report={report} managed={managed} />
        <SourcesList report={report} />
      </div>
      {footer && <footer className="border-t border-zinc-200 pt-4 print:hidden">{footer}</footer>}
    </article>
  );
}
