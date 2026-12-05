import type { Range } from "./schema";
import type { Difficulty } from "./derive";

function span(min: number, max: number, unit: string, plural: string): string {
  if (min === max) return `${min} ${min === 1 ? unit : plural}`;
  return `${min} to ${max} ${plural}`;
}

export function formatMinutes(r: Range): string {
  if (r === "unknown") return "unknown";
  if (r.max === 0) return "none";
  if (r.max < 90) return span(r.min, r.max, "min", "min");
  const h = (m: number) => Math.round((m / 60) * 2) / 2;
  return span(h(r.min), h(r.max), "hour", "hours");
}

export function formatDays(r: Range): string {
  if (r === "unknown") return "unknown";
  if (r.max === 0) return "none";
  if (r.max < 14) return span(r.min, r.max, "day", "days");
  const w = (d: number) => Math.max(1, Math.round(d / 7));
  return span(w(r.min), w(r.max), "week", "weeks");
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "Easy",
  moderate: "Moderate",
  hard: "Hard",
  blocked: "Needs provider approval",
  unclear: "Unclear",
};
