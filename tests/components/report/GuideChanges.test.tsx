import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { GuideChanges, guideChanges, previousVersion } from "@/components/report/GuideChanges";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);
const at = (id: string, createdAt: string, extra: Partial<ReportVersion> = {}): ReportVersion => ({ ...google, id, createdAt, seeded: false, ...extra });

describe("previousVersion", () => {
  test("is the newest earlier version the site would have shown: complete, no custom goal, same kind", () => {
    const now = at("now", "2026-12-07T00:00:00Z");
    const all = [
      now,
      at("partial", "2026-12-06T12:00:00Z", { complete: false }),
      at("goal", "2026-12-06T11:00:00Z", { intent: "post messages" }),
      at("prev", "2026-12-06T10:00:00Z"),
      at("older", "2026-12-05T10:00:00Z"),
      at("later", "2026-12-08T00:00:00Z"),
    ];
    expect(previousVersion(now, all)?.id).toBe("prev");
  });

  test("a hand-checked guide isn't compared with the agent's drafts", () => {
    const checked = at("seed", "2026-12-07T00:00:00Z", { seeded: true });
    expect(previousVersion(checked, [checked, at("agent", "2026-12-06T00:00:00Z")])).toBeUndefined();
  });
});

describe("guideChanges", () => {
  test("nothing changed when the answer is the same", () => {
    expect(guideChanges(at("a", "2026-12-06T00:00:00Z"), at("b", "2026-12-07T00:00:00Z"))).toEqual([]);
  });

  test("a different spelling of the app's name isn't a change", () => {
    // An own-app guide's answer names the app ("You need your own … OAuth app").
    const prev: ReportVersion = { ...xero, id: "a", createdAt: "2026-12-06T00:00:00Z", seeded: false, app: { ...xero.app, name: "Affinity" } };
    const next: ReportVersion = { ...prev, id: "b", createdAt: "2026-12-07T00:00:00Z", app: { ...xero.app, name: "Affinity CRM" } };
    expect(guideChanges(prev, next)).toEqual([]);
  });

  test("names what changed in the answer and the road, before and after", () => {
    const prev = at("a", "2026-12-06T00:00:00Z", { confidence: "low" });
    const next = at("b", "2026-12-07T00:00:00Z", { confidence: "medium", composio: { ...google.composio, authSchemes: ["OAUTH2", "API_KEY"] } });
    const changes = guideChanges(prev, next);
    expect(changes).toContainEqual({ what: "Confidence", before: "Low", after: "Medium" });
    // An older version that never recorded Composio's auth methods says so, rather than "no".
    expect(changes).toContainEqual({ what: "Composio accepts an API key", before: "Not recorded", after: "Yes" });
  });
});

describe("GuideChanges", () => {
  test("folds the changes behind a count, links the earlier version, and says changes may be the agent's", () => {
    const { container } = render(
      <GuideChanges previous={{ id: "r_prev", createdAt: "2026-12-06T10:00:00Z" }} changes={[{ what: "Confidence", before: "Low", after: "Medium" }]} />,
    );
    expect(container.querySelector("details summary")).toHaveTextContent("Changed since the previous check (6 Dec 2026): 1 thing");
    expect(container.querySelector("details")).toHaveTextContent("Confidence: Low → Medium");
    expect(screen.getByRole("link", { name: /open that version/i })).toHaveAttribute("href", "/r/r_prev");
    expect(container.querySelector("details")).toHaveTextContent(/provider changed something, or the agent found something different/);
  });

  test("an unchanged re-check says so in one line", () => {
    render(<GuideChanges previous={{ id: "r_prev", createdAt: "2026-12-06T10:00:00Z" }} changes={[]} />);
    expect(screen.getByTestId("guide-changes")).toHaveTextContent("Rechecked: same answer as the previous check (6 Dec 2026)");
  });
});
