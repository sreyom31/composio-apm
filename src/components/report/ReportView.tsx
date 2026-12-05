"use client";

import { useMemo, useState, type ReactNode } from "react";
import { computePaths, pathMatches, type Path } from "@/lib/report/derive";
import { chooseRoute } from "@/lib/report/route";
import type { ReportVersion, Step } from "@/lib/report/schema";
import { BlockersPlaybook } from "./BlockersPlaybook";
import { CorrectionsPanel } from "./CorrectionsPanel";
import { EvidenceSection } from "./EvidenceSection";
import { Header } from "./Header";
import { OutgrowPanel } from "./OutgrowPanel";
import { PathDetail } from "./PathDetail";
import { PathsCompared } from "./PathsCompared";
import { RegistrationSheet } from "./RegistrationSheet";
import { WhereThisSits } from "./WhereThisSits";
import { YourRoute } from "./YourRoute";

export type ReportViewProps = {
  report: ReportVersion;
  pathId?: string;
  onPathChange?: (pathId: string) => void;
  actions?: (ctx: { path: Path }) => ReactNode;
  changeIntent?: ReactNode;
  renderCheckbox?: (step: Step, path: Path) => ReactNode;
  nextStepId?: (path: Path) => string | undefined;
  draft?: boolean;
};

export function ReportView({ report, pathId, onPathChange, actions, changeIntent, renderCheckbox, nextStepId, draft }: ReportViewProps) {
  const paths = useMemo(() => computePaths(report), [report]);
  const recommended = useMemo(() => chooseRoute(report), [report]);
  const [selectedId, setSelectedId] = useState(pathId && paths.some((p) => p.id === pathId) ? pathId : recommended.pathId);
  const path = paths.find((p) => p.id === selectedId) ?? paths[0];
  const route = useMemo(() => chooseRoute(report, path?.combos[0]), [report, path]);
  const select = (id: string) => {
    setSelectedId(id);
    onPathChange?.(id);
  };
  const managed = route.case === "A";

  return (
    <article className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      <Header report={report} draft={draft} actions={path && actions?.({ path })} />
      <YourRoute route={route} changeIntent={changeIntent} />
      <WhereThisSits report={report} route={route} />
      {managed && <OutgrowPanel report={report} />}
      {path && (
        <>
          <PathsCompared
            paths={paths}
            selectedId={path.id}
            recommendedId={paths.find((p) => pathMatches(p, report.defaultChoices))?.id ?? recommended.pathId}
            title={managed ? "Paths compared: your own app, when you need it" : "Paths compared"}
            recommendedLabel={managed ? "Matches your goal" : "Recommended"}
            onSelect={select}
          />
          <PathDetail
            path={path}
            sources={report.sources}
            renderCheckbox={renderCheckbox ? (s) => renderCheckbox(s, path) : undefined}
            nextStepId={nextStepId?.(path)}
          />
          <BlockersPlaybook requirements={path.requirements} sources={report.sources} />
        </>
      )}
      <RegistrationSheet report={report} />
      {report.corrections && report.corrections.length > 0 && <CorrectionsPanel corrections={report.corrections} />}
      <EvidenceSection report={report} />
    </article>
  );
}
