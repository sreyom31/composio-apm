import type { ReportVersion, SourceRecord } from "./schema";

export type PublicReport = Omit<ReportVersion, "sources"> & { sources: Omit<SourceRecord, "text">[] };

/** The report as served over the JSON API: no stored page text. */
export function toPublicJson(r: ReportVersion): PublicReport {
  return { ...r, sources: r.sources.map(({ text: _text, ...rest }) => rest) };
}

/** The report as sent to the browser: same shape, page text emptied. */
export function toClientReport(r: ReportVersion): ReportVersion {
  return { ...r, sources: r.sources.map((s) => ({ ...s, text: "" })) };
}
