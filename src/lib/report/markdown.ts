import { choicesFromPathId } from "./derive";
import { formatDate, formatDays, formatMinutes } from "./format";
import { chooseRoute, selectPath } from "./route";
import type { ReportVersion } from "./schema";

/** One markdown export that works in a ticket and for a coding agent (spec 6.10). */
export function toMarkdown(r: ReportVersion, pathId: string, reportUrl: string): string {
  const path = selectPath(r, choicesFromPathId(r, pathId));
  const route = chooseRoute(r, path.choices);
  const out: string[] = [];
  out.push(`# OAuth setup guide: ${r.app.name}`);
  out.push("");
  out.push(`Written ${formatDate(r.createdAt)} · ${reportUrl}`);
  out.push("");
  out.push("## Your route");
  out.push("");
  out.push(route.recommendation);
  if (route.keyOption) out.push("", route.keyOption);
  if (route.assumption) out.push("", route.assumption);
  if (route.keyQuestion) out.push("", `Key question: ${route.keyQuestion}`);
  out.push("", `Next: ${route.nextAction.title}${route.nextAction.url ? ` (${route.nextAction.url})` : ""}`);
  out.push("", route.finishLine);
  if (route.launchNote) out.push("", route.launchNote);
  out.push("");
  out.push(`## Path: ${path.label}`);
  out.push("");
  out.push(`Hands-on: ${formatMinutes(path.handsOn)} · Waiting on the provider: ${formatDays(path.wait)}`);
  out.push("");
  for (const s of path.steps) {
    const human = s.lane === "you" ? ` — HUMAN REQUIRED: ${s.humanReason ?? "needs you"}` : "";
    out.push(`- [ ] ${s.title}${human}${s.url ? ` (${s.url})` : ""}`);
  }
  if (path.requirements.length) {
    out.push("", "## What blocks you", "");
    for (const q of path.requirements) {
      const cond = q.condition?.conditions ? ` (${q.condition.conditions})` : "";
      out.push(`- ${q.name}${cond}`);
    }
  }
  if (r.registrationSheet.length) {
    out.push("", "## Registration sheet", "", "| Field | Value |", "|---|---|");
    for (const f of r.registrationSheet) out.push(`| ${f.field} | ${f.value}${f.note ? ` (${f.note})` : ""} |`);
  }
  for (const a of r.artifacts) out.push("", `## ${a.title}`, "", "```", a.content, "```");
  if (r.unknowns.length) {
    out.push("", "## What we couldn't establish", "");
    for (const u of r.unknowns) out.push(`- ${u.question}: ${u.why} To settle it: ${u.howToSettle}`);
  }
  out.push("", "## Sources", "");
  for (const s of r.sources) out.push(`- [${s.id}] ${s.url}${s.kind === "community" ? " (community)" : ""}`);
  return out.join("\n") + "\n";
}
