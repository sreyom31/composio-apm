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

const untimed = (n: number) => `${n} ${n === 1 ? "step" : "steps"} with no set timeline`;

/**
 * "up to 12 weeks + 2 steps with no set timeline": says the waits we do know instead of "unknown"
 * whenever a step waits on someone who gives no timeline. The guide names those steps beside it.
 */
export function formatWait(p: WaitParts): string {
  if (p.wait !== "unknown") return formatDays(p.wait);
  if (p.waitOpen === 0) return "unknown";
  return p.waitKnown.max > 0 ? `${formatDays(p.waitKnown)} + ${untimed(p.waitOpen)}` : untimed(p.waitOpen);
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
  else if (parts.waitKnown.max > 0) waiting = `${formatDays(parts.waitKnown)} waiting for approval + ${untimed(parts.waitOpen)}`;
  else waiting = untimed(parts.waitOpen);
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

/** Each rating names its cause, not a degree of effort: "Long review" says more than "Hard". */
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: "No review",
  moderate: "Some requirements",
  hard: "Long review",
  blocked: "Needs provider approval",
  // Only when we couldn't confirm the provider lets outside developers do this at all (see difficultyOf).
  unclear: "Access not confirmed",
};

/** What each rating means, in a sentence: shown when the reader hovers the label. */
export const DIFFICULTY_MEANING: Record<Difficulty, string> = {
  easy: "No review, no extra requirements and nothing to wait for.",
  moderate: "Extra steps, a short wait, or a step that waits on someone with no set timeline.",
  hard: "The provider's review takes two weeks or more.",
  blocked: "The provider has to approve you as a partner, or offers no public API.",
  unclear: "We couldn't confirm that this provider lets outside developers register an OAuth app for this use. Ask them before you plan around it.",
};

/** A path rated "hard" for a fee alone, with no long review: the label says so instead of "Long review". */
export function feeOnly(p: { difficulty: Difficulty; waitKnown: { min: number; max: number } }): boolean {
  return p.difficulty === "hard" && p.waitKnown.max < 14;
}

const FEE_LABEL = "Fee applies";
const FEE_MEANING = "The provider charges a fee on this path. Its review, if any, takes under two weeks.";

/** The rating as shown on a path: its label and the sentence that explains it. */
export function ratingOf(p: { difficulty: Difficulty; waitKnown: { min: number; max: number } }): { label: string; meaning: string } {
  return feeOnly(p) ? { label: FEE_LABEL, meaning: FEE_MEANING } : { label: DIFFICULTY_LABEL[p.difficulty], meaning: DIFFICULTY_MEANING[p.difficulty] };
}
