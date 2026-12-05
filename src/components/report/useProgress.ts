"use client";

import { useCallback, useEffect, useState } from "react";
import type { Step } from "@/lib/report/schema";

/** Ticked steps per report version and path, saved in the browser (spec 6.6). */
export function useProgress(reportId: string, pathId: string) {
  const key = `progress:${reportId}:${pathId}`;
  const read = useCallback((): string[] => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "[]");
    } catch {
      return [];
    }
  }, [key]);
  const [done, setDone] = useState<string[]>(() => (typeof window === "undefined" ? [] : read()));
  useEffect(() => setDone(read()), [read]);

  const toggle = (stepId: string) => {
    const next = done.includes(stepId) ? done.filter((d) => d !== stepId) : [...done, stepId];
    setDone(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  const nextStepId = (steps: Step[]) => steps.find((s) => !done.includes(s.id))?.id;
  return { done, toggle, nextStepId };
}
