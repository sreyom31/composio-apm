import { choicesFromPathId, labelOf } from "./derive";
import { formatDate, formatMinutes, formatWait } from "./format";
import { chooseRoute, customerNotes, selectPath } from "./route";
import type { ReportVersion } from "./schema";

/** One markdown export that works in a ticket and for a coding agent (spec 6.10). */
const LABEL = { tested: "tested", documented: "documented", community: "community-reported", unverified: "unverified" } as const;

export function toMarkdown(r: ReportVersion, pathId: string, reportUrl: string, goal?: string): string {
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
  if (goal) out.push("", `Goal: ${goal}`);
  else if (r.intent) out.push("", `Written for the goal: ${r.intent}`);
  else if (route.assumption) out.push("", route.assumption);
  if (route.keyQuestion) out.push("", `Key question: ${route.keyQuestion}`);
  out.push("", `Next: ${route.nextAction.title}${route.nextAction.url ? ` (${route.nextAction.url})` : ""}`);
  out.push("", route.finishLine);
  const notes = customerNotes(r, route);
  if (notes.length) {
    out.push("", "Before you promise this to a customer:");
    for (const n of notes) out.push(`- ${n.title}${n.detail ? `. ${n.detail}` : ""}${n.claim ? ` (${LABEL[labelOf(n.claim, r.sources)]})` : ""}`);
  }
  out.push("");
  out.push(`## Path: ${path.label}`);
  out.push("");
  out.push(`Hands-on: ${formatMinutes(path.handsOn)} · Waiting: ${formatWait(path)}${path.untimedSteps.length ? ` (${path.untimedSteps.join("; ")})` : ""}`);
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
