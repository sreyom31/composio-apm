import type { Range } from "./schema";
import type { Difficulty } from "./derive";

type Part = { n: number; unit: string; plural: string };

/** "2–5 min", "45 min–2.5 hours", "5 min": one unit when both ends share it. */
function range(a: Part, b: Part): string {
  const one = (p: Part) => `${p.n} ${p.n === 1 ? p.unit : p.plural}`;
  if (a.unit === b.unit && a.n === b.n) return one(a);
  if (a.unit === b.unit) return `${a.n}–${b.n} ${b.plural}`;
  return `${one(a)}–${one(b)}`;
}

function minutesPart(m: number): Part {
  if (m < 90) return { n: m, unit: "min", plural: "min" };
  return { n: Math.round((m / 60) * 2) / 2, unit: "hour", plural: "hours" };
}

/** Estimates read as estimates: ranges from 10 minutes up are widened to the nearest 5. */
export function formatMinutes(r: Range): string {
  if (r === "unknown") return "unknown";
  if (r.max === 0) return "none";
  const min = r.min >= 10 ? Math.floor(r.min / 5) * 5 : r.min;
  const max = r.max >= 10 ? Math.ceil(r.max / 5) * 5 : r.max;
  return range(minutesPart(min), minutesPart(max));
}

function daysPart(d: number): Part {
  if (d < 14) return { n: d, unit: "day", plural: "days" };
  return { n: Math.max(1, Math.round(d / 7)), unit: "week", plural: "weeks" };
}

export function formatDays(r: Range): string {
  if (r === "unknown") return "unknown";
  if (r.max === 0) return "none";
  // A wait that can be zero is an upper bound ("up to 10 business days"), not a range starting at 1.
  if (r.min === 0) {
    const m = daysPart(r.max);
    return `up to ${m.n} ${m.n === 1 ? m.unit : m.plural}`;
  }
  const a = daysPart(r.min);
  const b = daysPart(r.max);
  return range(r.max >= 14 && r.min < 14 ? { n: Math.max(1, Math.round(r.min / 7)), unit: "week", plural: "weeks" } : a, b);
}

/** A path's wait: the total when every wait has a length, otherwise the known part and how many waits have none. */
export type WaitParts = { wait: Range; waitKnown: { min: number; max: number }; waitOpen: number };

const openWaits = (n: number) => `${n} ${n === 1 ? "wait" : "waits"} of unknown length`;

/**
 * "2–12 weeks, plus 2 waits of unknown length": says the waits we do know instead of "unknown"
 * whenever one step's wait has no stated length.
 */
export function formatWait(p: WaitParts): string {
  if (p.wait !== "unknown") return formatDays(p.wait);
  if (p.waitOpen === 0) return "unknown";
  return p.waitKnown.max > 0 ? `${formatDays(p.waitKnown)}, plus ${openWaits(p.waitOpen)}` : openWaits(p.waitOpen);
}

/** "20–65 min of your time · no wait for approval", worded so unknowns don't read as numbers. */
export function formatEffort(handsOn: Range, wait: Range | WaitParts): string {
  const h = formatMinutes(handsOn);
  const time = h === "unknown" ? "time not established" : h === "none" ? "no hands-on work" : `${h} of your time`;
  const parts: WaitParts | null = typeof wait === "object" && "waitOpen" in wait ? wait : null;
  const total = parts ? parts.wait : (wait as Range);
  const w = formatDays(total);
  let waiting: string;
  if (w === "none") waiting = "no wait for approval";
  else if (w !== "unknown") waiting = `${w} waiting for approval`;
  else if (!parts || parts.waitOpen === 0) waiting = "approval wait not established";
  else if (parts.waitKnown.max > 0) waiting = `${formatDays(parts.waitKnown)} waiting for approval, plus ${openWaits(parts.waitOpen)}`;
  else waiting = openWaits(parts.waitOpen);
  return `${time} · ${waiting}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "6 Dec 2026" from an ISO date or timestamp (UTC, so server and browser agree). */
export function formatDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Model text as a sentence with exactly one full stop. */
export function sentence(s: string): string {
  const t = s.trim().replace(/[.\s]+$/, "");
  return /[!?]$/.test(t) ? t : `${t}.`;
}

/** Model text for use mid-sentence: no full stop, first letter lower-cased unless it starts an acronym. */
export function asClause(s: string): string {
  const t = s.trim().replace(/[.\s]+$/, "");
  return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "Easy",
  moderate: "Moderate",
  hard: "Hard",
  blocked: "Needs provider approval",
  unclear: "Unclear",
};
