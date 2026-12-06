import { describe, expect, test } from "vitest";
import fs from "node:fs";
import {
  closestPath,
  computePaths,
  criticalWait,
  difficultyOf,
  evidenceSummary,
  labelOf,
  sumHandsOn,
} from "@/lib/report/derive";
import { ReportVersionSchema, type Claim, type ReportVersion, type Step } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);

const step = (id: string, extra: Partial<Step> = {}): Step => ({
  id,
  title: id,
  why: { text: id, launchCritical: false, evidence: [] },
  lane: "you",
  handsOnMinutes: { min: 0, max: 0 },
  ...extra,
});

describe("labelOf", () => {
  test("official source beats community", () => {
    const claim: Claim = {
      text: "x",
      launchCritical: false,
      evidence: [
        { kind: "source", sourceId: "S3", quote: "q" },
        { kind: "source", sourceId: "S1", quote: "q" },
      ],
    };
    expect(labelOf(claim, google.sources)).toBe("documented");
  });

  test("tested beats everything", () => {
    const claim: Claim = {
      text: "x",
      launchCritical: false,
      evidence: [
        { kind: "source", sourceId: "S1", quote: "q" },
        { kind: "tested", what: "w", observed: "o", at: "2026-12-06", performedBy: "agent" },
      ],
    };
    expect(labelOf(claim, google.sources)).toBe("tested");
  });

  test("no evidence is unverified", () => {
    expect(labelOf({ text: "x", launchCritical: false, evidence: [] }, google.sources)).toBe("unverified");
  });

  test("community only", () => {
    const claim: Claim = { text: "x", launchCritical: false, evidence: [{ kind: "source", sourceId: "S3", quote: "q" }] };
    expect(labelOf(claim, google.sources)).toBe("community");
  });
});

describe("time", () => {
  test("sumHandsOn adds ranges", () => {
    expect(
      sumHandsOn([step("a", { handsOnMinutes: { min: 10, max: 20 } }), step("b", { handsOnMinutes: { min: 30, max: 60 } })]),
    ).toEqual({ min: 40, max: 80 });
  });

  test("sumHandsOn is unknown if any step unknown", () => {
    expect(sumHandsOn([step("a"), step("b", { handsOnMinutes: "unknown" })])).toBe("unknown");
  });

  test("criticalWait respects dependsOn", () => {
    const steps = [
      step("A", { waitDays: { min: 2, max: 5 } }),
      step("B", { waitDays: { min: 1, max: 3 }, dependsOn: [] }),
      step("C", { waitDays: { min: 1, max: 1 }, dependsOn: ["A", "B"] }),
    ];
    expect(criticalWait(steps)).toEqual({ min: 3, max: 6 });
  });

  test("criticalWait defaults to previous step", () => {
    const steps = [step("A", { waitDays: { min: 1, max: 2 } }), step("B", { waitDays: { min: 3, max: 4 } })];
    expect(criticalWait(steps)).toEqual({ min: 4, max: 6 });
  });

  test("criticalWait unknown propagates", () => {
    expect(criticalWait([step("A", { waitDays: "unknown" })])).toBe("unknown");
  });
});

describe("difficultyOf", () => {
  const none = { status: "self-serve" as const, wait: { min: 0, max: 0 }, requirements: [] };
  test("partner-only is blocked", () => {
    expect(difficultyOf({ ...none, status: "partner-only" })).toBe("blocked");
  });
  test("unclear means one thing: we couldn't confirm the provider offers OAuth", () => {
    expect(difficultyOf({ ...none, status: "unconfirmed" })).toBe("unclear");
  });
  test("a wait nobody times no longer hides the rating: the path is rated on what is known", () => {
    expect(difficultyOf({ ...none, wait: "unknown", waitKnown: { min: 0, max: 84 }, waitOpen: 2 })).toBe("hard");
    expect(difficultyOf({ ...none, wait: "unknown", waitKnown: { min: 0, max: 3 }, waitOpen: 1 })).toBe("moderate");
  });
  test("an untimed wait alone is at least moderate, never easy", () => {
    expect(difficultyOf({ ...none, wait: "unknown", waitKnown: { min: 0, max: 0 }, waitOpen: 1 })).toBe("moderate");
    expect(difficultyOf({ ...none, wait: "unknown" })).toBe("moderate");
  });
  test("long wait is hard", () => {
    expect(difficultyOf({ ...none, wait: { min: 7, max: 21 } })).toBe("hard");
  });
  test("short wait is moderate", () => {
    expect(difficultyOf({ ...none, wait: { min: 1, max: 3 } })).toBe("moderate");
  });
  test("nothing in the way is easy", () => {
    expect(difficultyOf(none)).toBe("easy");
  });
});

describe("evidenceSummary", () => {
  test("counts labels across the report", () => {
    const s = evidenceSummary(google);
    expect(s.tested).toBe(0);
    expect(s.community).toBe(2);
    expect(s.documented).toBe(8);
    // 1 unknown + 1 unverified claim (connect-test-user has no evidence)
    expect(s.unknown).toBe(2);
  });
});

describe("computePaths", () => {
  test("google paths", () => {
    const paths = computePaths(google);
    expect(paths.length).toBeLessThanOrEqual(6);
    expect(paths.map((p) => p.difficulty)).toEqual(["easy", "moderate", "hard", "hard"]);
    expect(paths[0].requirements).toEqual([]);
    expect(paths[0].label).toBe("Testing (up to 100 test users)");
    const read = paths.find((p) => p.choices.capability === "read-inbox" && p.choices.audience === "public");
    expect(read?.requirements.map((r) => r.id)).toContain("restricted-assessment");
    expect(paths.some((p) => p.id === "public.read-inbox")).toBe(true);
  });

  test("joins the parts of a path label with a middle dot, keeping each choice's own capitals", () => {
    expect(computePaths(google).map((p) => p.label)).toContain("Public · Read the inbox");
  });

  test("merges identical combos", () => {
    const testing = computePaths(google).filter((p) => p.choices.audience === "testing");
    expect(testing).toHaveLength(1);
    expect(testing[0].combos).toHaveLength(3);
  });

  test("caps at 6 and keeps default", () => {
    const a = ["a0", "a1", "a2", "a3"];
    const b = ["b0", "b1", "b2"];
    const requirements = a.flatMap((ai, i) =>
      b.map((bj, j) => ({
        id: `r-${ai}-${bj}`,
        name: `r ${ai} ${bj}`,
        trigger: { a: [ai], b: [bj] },
        steps: [step(`s-${ai}-${bj}`, { waitDays: { min: 0, max: i * 3 + j } })],
      })),
    );
    const synthetic: ReportVersion = {
      ...google,
      options: [
        { id: "a", type: "capability", label: "A", choices: a.map((id) => ({ id, label: id })) },
        { id: "b", type: "scale", label: "B", choices: b.map((id) => ({ id, label: id })) },
      ],
      defaultChoices: { a: "a3", b: "b2" },
      baseSteps: [],
      requirements,
    };
    const paths = computePaths(synthetic);
    expect(paths).toHaveLength(6);
    expect(paths.some((p) => p.id === "a3.b2")).toBe(true);
  });
});

describe("closestPath", () => {
  const slack = ReportVersionSchema.parse(JSON.parse(fs.readFileSync("data/seeded/slack.json", "utf8")));
  const paths = computePaths(slack);

  test("an exact match returns that path and the matching combination", () => {
    const fit = closestPath(slack, paths, { audience: "testing", capability: "post", scale: "below" });
    expect(fit?.exact).toBe(true);
    expect(fit?.path.choices.audience).toBe("testing");
    expect(fit?.combo).toMatchObject({ audience: "testing", capability: "post" });
  });

  test("a combination that isn't kept as a path lands on the nearest one, keeping audience and capability", () => {
    // The intent mapper returned exactly this for "post a message in my customers' workspaces"; no path has scale "ready".
    const fit = closestPath(slack, paths, { audience: "public", capability: "post", scale: "ready" });
    expect(fit).not.toBeNull();
    expect(fit?.exact).toBe(false);
    expect(fit?.combo).toMatchObject({ audience: "public", capability: "post" });
    expect(fit?.path.combos).toContainEqual(fit?.combo);
  });

  test("rating on what is known doesn't reorder the paths: untimed ones still list after the timed ones", () => {
    expect(paths.map((p) => p.choices.audience)).toEqual(["org", "org", "org", "testing", "testing", "public"]);
    expect(paths.map((p) => p.difficulty)).toEqual(["easy", "moderate", "moderate", "moderate", "moderate", "hard"]);
    expect(paths[5].untimedSteps).toEqual(["Confirm what authorizes your pilot before charging", "Recruit pilot workspaces and verify real usage"]);
  });

  test("no options to match gives the first path", () => {
    expect(closestPath(google, computePaths(google), {})?.path.id).toBe(computePaths(google)[0].id);
  });
});
