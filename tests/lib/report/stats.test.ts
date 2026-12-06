import { describe, expect, test } from "vitest";
import { evidenceSummary, splitUnknowns } from "@/lib/report/derive";
import { ratingOf } from "@/lib/report/format";
import { selectPath } from "@/lib/report/route";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import { libraryStats } from "@/lib/report/stats";
import slackJson from "../../../data/seeded/slack.json";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const slack = ReportVersionSchema.parse(slackJson);
const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);
const guides: ReportVersion[] = [slack, google, xero];

describe("libraryStats", () => {
  test("counts the guides and how many can start today without registering an app", () => {
    const s = libraryStats(guides);
    expect(s.total).toBe(3);
    // Slack and Gmail run on Composio's app; the Xero-like fixture needs your own.
    expect(s.startToday).toBe(2);
  });

  test("counts public launches by what they need, and every guide lands in exactly one group", () => {
    const s = libraryStats(guides);
    expect(s.launch.reduce((n, g) => n + g.count, 0)).toBe(3);
    expect(s.launch.find((g) => g.key === "requires-review")?.count).toBe(guides.filter((g) => g.status.launch === "requires-review").length);
  });

  test("tallies the ratings each guide's road shows", () => {
    const s = libraryStats(guides);
    expect(s.ratings.reduce((n, r) => n + r.count, 0)).toBe(3);
    for (const g of guides) expect(s.ratings.map((r) => r.label)).toContain(ratingOf(selectPath(g)).label);
  });

  test("lists the longest stated waits first, linking each guide", () => {
    const s = libraryStats(guides);
    const days = s.longestWaits.map((w) => w.maxDays);
    expect([...days].sort((a, b) => b - a)).toEqual(days);
    expect(s.longestWaits.every((w) => w.maxDays > 0 && w.id && w.name)).toBe(true);
    expect(s.longestWaits.map((w) => w.name)).toContain("Slack");
  });

  test("adds up the evidence behind every guide, keeping open questions apart from statements we couldn't back up", () => {
    const s = libraryStats(guides);
    const ev = guides.map(evidenceSummary);
    const split = guides.map((g) => splitUnknowns(g.unknowns));
    expect(s.evidence).toEqual({
      tested: ev.reduce((n, e) => n + e.tested, 0),
      documented: ev.reduce((n, e) => n + e.documented, 0),
      community: ev.reduce((n, e) => n + e.community, 0),
      open: split.reduce((n, u) => n + u.open.length, 0),
      unbacked: split.reduce((n, u) => n + u.unbacked.length, 0),
    });
    expect(s.handChecked).toBe(1);
  });
});
