"use client";

import { useMemo, useState, type ReactNode } from "react";
import { computePaths } from "@/lib/report/derive";
import { chooseRoute } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import { ReportView } from "./ReportView";
import { ShareBar } from "./ShareBar";
import { useProgress } from "./useProgress";

/** The interactive report page: path in the URL, progress in the browser, share actions. */
export function ReportClient({ report, pathId, changeIntent }: { report: ReportVersion; pathId?: string; changeIntent?: ReactNode }) {
  const paths = useMemo(() => computePaths(report), [report]);
  const initial = pathId && paths.some((p) => p.id === pathId) ? pathId : chooseRoute(report).pathId;
  const [current, setCurrent] = useState(initial);
  const progress = useProgress(report.id, current);

  return (
    <ReportView
      key={report.id}
      report={report}
      pathId={initial}
      onPathChange={(id) => {
        setCurrent(id);
        const url = new URL(window.location.href);
        url.searchParams.set("path", id);
        window.history.replaceState(null, "", url);
      }}
      actions={() => <ShareBar report={report} pathId={current} />}
      changeIntent={changeIntent}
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
