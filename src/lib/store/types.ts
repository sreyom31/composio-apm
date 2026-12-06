import type { ReportVersion } from "@/lib/report/schema";

export type RunStatus = "running" | "done" | "incomplete";

export type RunRecord = {
  id: string;
  slug: string;
  input: string;
  intent?: string;
  status: RunStatus;
  startedAt: string;
  heartbeatAt: string;
  reportId?: string;
};

export type RunEventType = "stage" | "finding" | "source" | "warning" | "draft" | "done" | "incomplete";

export type RunEvent = {
  seq: number;
  at: string;
  type: RunEventType;
  message: string;
  data?: unknown;
};

export interface Store {
  createRun(r: RunRecord): Promise<void>;
  getRun(id: string): Promise<RunRecord | null>;
  updateRun(id: string, patch: Partial<RunRecord>): Promise<void>;
  activeRunForSlug(slug: string): Promise<string | null>;
  /** Claim an app for a new run. Returns null when claimed, or the id of the run that already owns it. */
  claimSlug(slug: string, runId: string): Promise<string | null>;
  /** Record that a run is alive without touching its status. */
  heartbeat(runId: string): Promise<void>;
  appendEvent(runId: string, e: Omit<RunEvent, "seq" | "at">): Promise<RunEvent>;
  readEvents(runId: string, fromSeq: number): Promise<RunEvent[]>;
  saveVersion(v: ReportVersion): Promise<void>;
  getVersion(id: string): Promise<ReportVersion | null>;
  latestForSlug(slug: string): Promise<ReportVersion | null>;
  /** Every saved version of an app (hand-checked ones included), newest first. */
  versionsForSlug(slug: string): Promise<ReportVersion[]>;
  listSlugsWithVersions(): Promise<string[]>;
  putStage(runId: string, stage: string, value: unknown): Promise<void>;
  getStage<T>(runId: string, stage: string): Promise<T | null>;
}

export type StoreOptions = { seeded?: () => ReportVersion[] };

export function newest(versions: ReportVersion[]): ReportVersion | null {
  return versions.reduce<ReportVersion | null>((best, v) => (!best || v.createdAt > best.createdAt ? v : best), null);
}

/** The version shown for an app: newest complete one without a custom goal, else newest complete, else newest. */
export function canonical(versions: ReportVersion[]): ReportVersion | null {
  return (
    newest(versions.filter((v) => v.complete && !v.intent)) ?? newest(versions.filter((v) => v.complete)) ?? newest(versions)
  );
}
