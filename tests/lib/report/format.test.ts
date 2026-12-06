import { describe, expect, test } from "vitest";
import { asClause, formatDate, formatDays, formatEffort, formatMinutes, formatWait, ratingOf, sentence } from "@/lib/report/format";

describe("formatMinutes", () => {
  test("rounds to 5-minute steps outward and uses an en dash", () => {
    expect(formatMinutes({ min: 21, max: 65 })).toBe("20–65 min");
    expect(formatMinutes({ min: 46, max: 143 })).toBe("45 min–2.5 hours");
  });
  test("keeps small numbers exact", () => {
    expect(formatMinutes({ min: 2, max: 5 })).toBe("2–5 min");
    expect(formatMinutes({ min: 5, max: 5 })).toBe("5 min");
  });
  test("none and unknown", () => {
    expect(formatMinutes({ min: 0, max: 0 })).toBe("none");
    expect(formatMinutes("unknown")).toBe("unknown");
  });
  test("hours", () => {
    expect(formatMinutes({ min: 120, max: 240 })).toBe("2–4 hours");
  });
});

describe("formatDays", () => {
  test("days and weeks with an en dash", () => {
    expect(formatDays({ min: 2, max: 5 })).toBe("2–5 days");
    expect(formatDays({ min: 14, max: 42 })).toBe("2–6 weeks");
    expect(formatDays({ min: 0, max: 0 })).toBe("none");
  });

  test("a wait that can be zero reads as an upper bound, not a range that starts at one", () => {
    expect(formatDays({ min: 0, max: 14 })).toBe("up to 2 weeks");
    expect(formatDays({ min: 0, max: 3 })).toBe("up to 3 days");
    expect(formatDays({ min: 0, max: 1 })).toBe("up to 1 day");
  });
});

describe("formatWait", () => {
  test("says the waits we know when another has no stated length", () => {
    expect(formatWait({ wait: "unknown", waitKnown: { min: 0, max: 84 }, waitOpen: 2 })).toBe("up to 12 weeks + 2 steps with no set timeline");
    expect(formatWait({ wait: "unknown", waitKnown: { min: 0, max: 0 }, waitOpen: 1 })).toBe("1 step with no set timeline");
  });

  test("is the plain total when every wait has a length", () => {
    expect(formatWait({ wait: { min: 14, max: 42 }, waitKnown: { min: 14, max: 42 }, waitOpen: 0 })).toBe("2–6 weeks");
    expect(formatWait({ wait: { min: 0, max: 0 }, waitKnown: { min: 0, max: 0 }, waitOpen: 0 })).toBe("none");
  });
});

describe("formatDate", () => {
  test("ISO timestamps read as day month year", () => {
    expect(formatDate("2026-12-06T02:41:14.143Z")).toBe("6 Dec 2026");
    expect(formatDate("2026-01-09")).toBe("9 Jan 2026");
  });
});

describe("sentence helpers", () => {
  test("sentence ends with exactly one full stop", () => {
    expect(sentence("Find issues.")).toBe("Find issues.");
    expect(sentence("Find issues")).toBe("Find issues.");
    expect(sentence("Find issues..")).toBe("Find issues.");
  });
  test("asClause lower-cases the first letter and drops the full stop, for use mid-sentence", () => {
    expect(asClause("Find, create, and update issues.")).toBe("find, create, and update issues");
    expect(asClause("OAuth apps only.")).toBe("OAuth apps only");
  });
});

describe("formatEffort", () => {
  test("reads naturally for known, none and unknown values", () => {
    expect(formatEffort({ min: 21, max: 65 }, { min: 0, max: 0 })).toBe("20–65 min of your time · no wait for approval");
    expect(formatEffort({ min: 30, max: 60 }, { min: 14, max: 42 })).toBe("30–60 min of your time · 2–6 weeks waiting for approval");
    expect(formatEffort("unknown", "unknown")).toBe("time not established · approval wait not established");
  });

  test("a path with open-ended waits still states the review time that is published", () => {
    expect(formatEffort({ min: 300, max: 1080 }, { wait: "unknown", waitKnown: { min: 0, max: 84 }, waitOpen: 2 })).toBe(
      "5–18 hours of your time · up to 12 weeks waiting for approval + 2 steps with no set timeline",
    );
    expect(formatEffort({ min: 80, max: 270 }, { wait: "unknown", waitKnown: { min: 0, max: 0 }, waitOpen: 1 })).toBe("80 min–4.5 hours of your time · 1 step with no set timeline");
  });
});

describe("ratingOf", () => {
  const none = { min: 0, max: 0 };
  test("each rating names its cause", () => {
    expect(ratingOf({ difficulty: "easy", waitKnown: none }).label).toBe("No review");
    expect(ratingOf({ difficulty: "moderate", waitKnown: { min: 0, max: 3 } }).label).toBe("Some requirements");
    expect(ratingOf({ difficulty: "hard", waitKnown: { min: 14, max: 42 } }).label).toBe("Long review");
    expect(ratingOf({ difficulty: "blocked", waitKnown: none }).label).toBe("Needs provider approval");
    expect(ratingOf({ difficulty: "unclear", waitKnown: none }).label).toBe("Access not confirmed");
  });

  test("a fee with no long review says 'Fee applies', so 'Long review' stays literally true", () => {
    const r = ratingOf({ difficulty: "hard", waitKnown: { min: 0, max: 5 } });
    expect(r.label).toBe("Fee applies");
    expect(r.meaning).toContain("charges a fee");
  });
});
