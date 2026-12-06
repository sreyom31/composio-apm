import type {
  Claim,
  Label,
  Option,
  Range,
  ReportVersion,
  Requirement,
  SourceRecord,
  StageStatus,
  Step,
} from "./schema";

const LABEL_RANK: Record<Label, number> = { tested: 3, documented: 2, community: 1, unverified: 0 };

/** Strongest evidence on a claim decides its label (spec 9). */
export function labelOf(claim: Claim, sources: SourceRecord[]): Label {
  let best: Label = "unverified";
  for (const e of claim.evidence) {
    let label: Label;
    if (e.kind === "tested") label = "tested";
    else {
      const src = sources.find((s) => s.id === e.sourceId);
      if (!src) continue;
      label = src.kind === "official" ? "documented" : "community";
    }
    if (LABEL_RANK[label] > LABEL_RANK[best]) best = label;
  }
  return best;
}

/** Every claim in the report, in reading order. */
export function allClaims(r: Pick<ReportVersion, "baseSteps" | "requirements">): Claim[] {
  const claims: Claim[] = [];
  const fromSteps = (steps: Step[]) => steps.forEach((s) => claims.push(s.why));
  fromSteps(r.baseSteps);
  for (const req of r.requirements) {
    if (req.condition) claims.push(req.condition);
    fromSteps(req.steps);
    if (req.cost) claims.push(req.cost);
    req.rejectionReasons?.forEach((c) => claims.push(c));
  }
  return claims;
}

export type EvidenceSummary = { tested: number; documented: number; community: number; unknown: number };

export function evidenceSummary(r: ReportVersion): EvidenceSummary {
  const out: EvidenceSummary = { tested: 0, documented: 0, community: 0, unknown: r.unknowns.length };
  for (const c of allClaims(r)) {
    const label = labelOf(c, r.sources);
    if (label === "unverified") out.unknown++;
    else out[label]++;
  }
  return out;
}

export function sumHandsOn(steps: Step[]): Range {
  let min = 0;
  let max = 0;
  for (const s of steps) {
    if (s.handsOnMinutes === "unknown") return "unknown";
    min += s.handsOnMinutes.min;
    max += s.handsOnMinutes.max;
  }
  return { min, max };
}

/**
 * Longest chain of provider waits. A step starts after its dependsOn finish;
 * no dependsOn means "after the previous step"; dependsOn [] means "no dependency".
 */
export function criticalWait(steps: Step[]): Range {
  if (steps.some((s) => s.waitDays === "unknown")) return "unknown";
  return knownWait(steps);
}

/** The same chain counting only waits with a stated length: what can be said when some waits are unknown. */
export function knownWait(steps: Step[]): { min: number; max: number } {
  const ends = new Map<string, { min: number; max: number }>();
  let total = { min: 0, max: 0 };
  steps.forEach((s, i) => {
    const deps = s.dependsOn ?? (i > 0 ? [steps[i - 1].id] : []);
    let start = { min: 0, max: 0 };
    for (const d of deps) {
      const e = ends.get(d);
      if (e) start = { min: Math.max(start.min, e.min), max: Math.max(start.max, e.max) };
    }
    const w = s.waitDays && s.waitDays !== "unknown" ? s.waitDays : { min: 0, max: 0 };
    const end = { min: start.min + w.min, max: start.max + w.max };
    ends.set(s.id, end);
    total = { min: Math.max(total.min, end.min), max: Math.max(total.max, end.max) };
  });
  return total;
}

export type Difficulty = "easy" | "moderate" | "hard" | "blocked" | "unclear";

const DIFFICULTY_ORDER: Difficulty[] = ["easy", "moderate", "hard", "unclear", "blocked"];

/**
 * Rated on what is known. A step whose wait nobody times doesn't hide the review time the provider does
 * publish or the work involved: it makes the path at least "moderate" and is named beside the estimate.
 * "unclear" is kept for one case only: we couldn't confirm the provider offers OAuth to outside developers.
 */
export function difficultyOf(p: {
  status: StageStatus;
  wait: Range;
  waitKnown?: { min: number; max: number };
  waitOpen?: number;
  requirements: Requirement[];
}): Difficulty {
  if (p.status === "partner-only" || p.status === "no-public-api") return "blocked";
  if (p.status === "unconfirmed") return "unclear";
  const known = p.wait === "unknown" ? (p.waitKnown ?? { min: 0, max: 0 }) : p.wait;
  const untimed = p.wait === "unknown";
  if (known.max >= 14 || p.requirements.some((r) => r.cost)) return "hard";
  if (known.max > 0 || untimed || p.requirements.length > 0) return "moderate";
  return "easy";
}

/** Where a path sorts in a list: rated paths first, then those with a wait nobody times, then blocked ones. */
export function orderRank(p: { difficulty: Difficulty; wait: Range }): number {
  return DIFFICULTY_ORDER.indexOf(p.wait === "unknown" && p.difficulty !== "blocked" ? "unclear" : p.difficulty);
}

export type Path = {
  id: string;
  choices: Record<string, string>;
  /** Every option combination this path covers (identical combos are merged). */
  combos: Record<string, string>[];
  label: string;
  status: StageStatus;
  steps: Step[];
  requirements: Requirement[];
  handsOn: Range;
  wait: Range;
  /** The waits that have a stated length, chained. Equals `wait` when none is unknown. */
  waitKnown: { min: number; max: number };
  /** How many steps wait on someone for a length nobody states. */
  waitOpen: number;
  /** Those steps by title, so the estimate can say what it is waiting on. */
  untimedSteps: string[];
  difficulty: Difficulty;
  blockers: string[];
};

export const MAX_PATHS = 6;

function cartesian(r: ReportVersion): Record<string, string>[] {
  let combos: Record<string, string>[] = [{}];
  for (const opt of r.options) {
    combos = combos.flatMap((c) => opt.choices.map((ch) => ({ ...c, [opt.id]: ch.id })));
  }
  return combos;
}

function applies(req: Requirement, choices: Record<string, string>): boolean {
  return Object.entries(req.trigger).every(([opt, allowed]) => allowed.includes(choices[opt]));
}

export function pathIdOf(r: ReportVersion, choices: Record<string, string>): string {
  return r.options.map((o) => choices[o.id]).join(".");
}

export function choicesFromPathId(r: ReportVersion, pathId: string): Record<string, string> {
  const parts = pathId.split(".");
  return Object.fromEntries(r.options.map((o, i) => [o.id, parts[i]]).filter(([, v]) => v));
}

export function pathMatches(p: Path, choices: Record<string, string>): boolean {
  return p.combos.some((c) => Object.entries(choices).every(([k, v]) => c[k] === v));
}

const OPTION_WEIGHT: Record<Option["type"], number> = { audience: 4, capability: 2, scale: 1 };

export type PathFit = { path: Path; combo: Record<string, string>; exact: boolean };

/**
 * The researched path nearest to a set of choices, with the option combination on it that fits best.
 * An exact match wins. Otherwise who installs the app outweighs what it does, which outweighs scale:
 * not every combination is kept as a path (MAX_PATHS), so a goal can land between two of them.
 * Ties go to the earlier, easier path.
 */
export function closestPath(r: ReportVersion, paths: Path[], choices: Record<string, string>): PathFit | null {
  const asked = r.options.filter((o) => choices[o.id] !== undefined);
  let best: (PathFit & { score: number }) | null = null;
  for (const path of paths) {
    for (const combo of path.combos) {
      const hits = asked.filter((o) => combo[o.id] === choices[o.id]);
      const score = hits.reduce((n, o) => n + OPTION_WEIGHT[o.type], 0);
      if (!best || score > best.score) best = { path, combo, exact: hits.length === asked.length, score };
    }
  }
  return best && { path: best.path, combo: best.combo, exact: best.exact };
}

export function computePaths(r: ReportVersion): Path[] {
  const groups = new Map<string, Record<string, string>[]>();
  const stageOf = (c: Record<string, string>): StageStatus =>
    c.audience === "testing" ? r.status.testing : r.status.launch;
  for (const combo of cartesian(r)) {
    const reqIds = r.requirements.filter((q) => applies(q, combo)).map((q) => q.id).sort();
    const key = `${stageOf(combo)}|${reqIds.join(",")}`;
    groups.set(key, [...(groups.get(key) ?? []), combo]);
  }

  let paths: Path[] = [...groups.values()].map((combos) => {
    const choices = combos[0];
    const requirements = r.requirements.filter((q) => applies(q, choices));
    const steps = [...r.baseSteps, ...requirements.flatMap((q) => q.steps)];
    const status = stageOf(choices);
    const wait = criticalWait(steps);
    const waitKnown = knownWait(steps);
    const untimedSteps = steps.filter((x) => x.waitDays === "unknown").map((x) => x.title);
    const label = r.options
      .filter((o) => o.choices.length > 1 && new Set(combos.map((c) => c[o.id])).size === 1)
      .map((o) => o.choices.find((ch) => ch.id === choices[o.id])?.label ?? choices[o.id])
      .join(" · ");
    return {
      id: pathIdOf(r, choices),
      choices,
      combos,
      label: label || "Any use",
      status,
      steps,
      requirements,
      handsOn: sumHandsOn(steps),
      wait,
      waitKnown,
      waitOpen: untimedSteps.length,
      untimedSteps,
      difficulty: difficultyOf({ status, wait, waitKnown, waitOpen: untimedSteps.length, requirements }),
      blockers: requirements.map((q) => q.name),
    };
  });

  const waitMax = (p: Path) => (p.wait === "unknown" ? Number.POSITIVE_INFINITY : p.wait.max);
  // Same order as before the rating changed: a path with an untimed wait still lists after the fully timed ones.
  paths.sort((a, b) => orderRank(a) - orderRank(b) || waitMax(a) - waitMax(b));

  if (paths.length > MAX_PATHS) {
    const def = paths.find((p) => pathMatches(p, r.defaultChoices));
    const kept = paths.slice(0, MAX_PATHS);
    if (def && !kept.includes(def)) kept[MAX_PATHS - 1] = def;
    paths = kept;
  }
  return paths;
}

/** Unknowns our own checks created: a statement the cited source didn't back up (see checks.ts, condition-check.ts). */
export function isUnbacked(u: { why: string }): boolean {
  return /doesn't support this|couldn't find this in the source/i.test(u.why);
}

/** Open questions a person wrote down, and statements the fact-check took out: counted apart so the numbers match the lists. */
export function splitUnknowns<T extends { why: string }>(unknowns: T[]): { open: T[]; unbacked: T[] } {
  return { open: unknowns.filter((u) => !isUnbacked(u)), unbacked: unknowns.filter(isUnbacked) };
}
