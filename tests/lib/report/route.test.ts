import { describe, expect, test } from "vitest";
import { chooseRoute, FINISH_LINE } from "@/lib/report/route";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);

describe("chooseRoute", () => {
  test("case A when Composio manages the app and covers the intent", () => {
    const r = chooseRoute(google);
    expect(r.case).toBe("A");
    expect(r.recommendation.startsWith("You can start today with no OAuth setup.")).toBe(true);
    expect(r.nextAction.title).toContain("Composio");
    expect(r.firstBlocker).toBeUndefined();
  });

  test("case A2 when the managed app doesn't cover the intent", () => {
    const g: ReportVersion = { ...google, composio: { ...google.composio, coversIntent: "no" } };
    const r = chooseRoute(g);
    expect(r.case).toBe("A2");
    expect(r.recommendation).toContain("but it can't");
    expect(r.firstBlocker).toBe("Brand verification");
  });

  test("case B when Composio has no managed app", () => {
    const r = chooseRoute(xero);
    expect(r.case).toBe("B");
    expect(r.recommendation.startsWith("You need your own Xero OAuth app")).toBe(true);
    expect(r.keyQuestion).toBe(xero.keyQuestion);
    expect(r.nextAction).toEqual({ title: "Create an app in the Xero developer portal", url: "https://developer.xero.com/app/manage" });
  });

  test("no-oauth when the provider only offers API keys", () => {
    const k: ReportVersion = { ...xero, status: { testing: "api-keys-only", launch: "api-keys-only" } };
    const r = chooseRoute(k);
    expect(r.case).toBe("no-oauth");
    expect(r.recommendation).toContain("API keys");
  });

  test("uses given choices to pick the path", () => {
    expect(chooseRoute(google, { audience: "testing" }).pathId).toBe("testing.sign-in");
  });

  test("defaults to defaultChoices", () => {
    expect(chooseRoute(google).pathId).toBe("public.read-inbox");
  });

  test("the assumption reads as one sentence: no capital mid-sentence, one full stop", () => {
    const r = { ...google, assumedIntent: "Find, create, and update issues for the user." };
    expect(chooseRoute(r).assumption).toBe("Assuming your agent will find, create, and update issues for the user.");
  });

  test("states the assumption when no intent was given", () => {
    expect(chooseRoute(google).assumption?.startsWith("Assuming")).toBe(true);
    expect(chooseRoute(xero).assumption).toBeUndefined();
  });

  test("finish line is verbatim", () => {
    expect(chooseRoute(google).finishLine).toBe(FINISH_LINE);
    expect(FINISH_LINE).toBe(
      "You'll know it works when a second user (a different account or workspace) authorizes through your Composio auth config and the action succeeds.",
    );
  });

  test("launch note lists what the hardest public path adds", () => {
    const r = chooseRoute(google, { audience: "public", capability: "sign-in" });
    expect(r.launchNote).toContain("Restricted scope security assessment");
    expect(chooseRoute(google).launchNote).toBeUndefined();
  });
});
