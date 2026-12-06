"use client";

import { useMemo, useState, type ReactNode } from "react";
import { computePaths, pathMatches } from "@/lib/report/derive";
import { chooseRoute } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import { ChangeIntent } from "./ChangeIntent";
import { ReportView } from "./ReportView";
import { Reinvestigate, ShareBar } from "./ShareBar";
import { useProgress } from "./useProgress";

/** The interactive report page: path in the URL, progress in the browser, share actions. */
export function ReportClient({ report, pathId }: { report: ReportVersion; pathId?: string; changeIntent?: ReactNode }) {
  const paths = useMemo(() => computePaths(report), [report]);
  const initial = pathId && paths.some((p) => p.id === pathId) ? pathId : chooseRoute(report).pathId;
  const [current, setCurrent] = useState(initial);
  const [forced, setForced] = useState<string | null>(null);
  const setUrl = (id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("path", id);
    window.history.replaceState(null, "", url);
  };
  const progress = useProgress(report.id, current);

  return (
    <ReportView
      key={`${report.id}:${forced ?? ""}`}
      report={report}
      pathId={forced ?? initial}
      onPathChange={(id) => {
        setCurrent(id);
        setUrl(id);
      }}
      actions={() => <ShareBar report={report} pathId={current} />}
      footer={<Reinvestigate report={report} />}
      changeIntent={
        <ChangeIntent
          reportId={report.id}
          appName={report.app.name}
          slug={report.app.slug}
          onChoices={(choices) => {
            const p = paths.find((x) => pathMatches(x, choices));
            if (!p) return;
            setForced(p.id);
            setCurrent(p.id);
            setUrl(p.id);
          }}
        />
      }
      renderCheckbox={(s) => (
        <input
          type="checkbox"
          aria-label={`Done: ${s.title}`}
          checked={progress.done.includes(s.id)}
          onChange={() => progress.toggle(s.id)}
          className="size-4 accent-zinc-900"
        />
      )}
      nextStepId={(p) => progress.nextStepId(p.steps)}
    />
  );
}
