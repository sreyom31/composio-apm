import fs from "node:fs";
import { describe, expect, test } from "vitest";
import { labelOf } from "@/lib/report/derive";
import { toMarkdown } from "@/lib/report/markdown";
import { chooseRoute, COMPOSIO_AUTH_CONFIGS_URL, customerNotes } from "@/lib/report/route";
import { ReportDraftSchema, ReportVersionSchema } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const slack = ReportVersionSchema.parse(JSON.parse(fs.readFileSync("data/seeded/slack.json", "utf8")));
const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);

describe("the first action", () => {
  test("starting on Composio's app links to where auth configs are created", () => {
    const next = chooseRoute(slack).nextAction;
    expect(next.url).toBe(COMPOSIO_AUTH_CONFIGS_URL);
    expect(next.cta).toBe("Open Composio auth configs");
  });

  test("an own-app route still links to the provider's page", () => {
    expect(chooseRoute(xero).nextAction.url).toBe("https://developer.xero.com/app/manage");
  });
});

describe("steps that happen in Composio", () => {
  const gmail = ReportVersionSchema.parse(JSON.parse(fs.readFileSync("data/seeded/gmail.json", "utf8")));

  test("saving the provider's credentials links to Composio's auth configs, not back to the provider", () => {
    for (const [guide, id] of [[slack, "credentials"], [gmail, "auth-config"]] as const) {
      const steps = [...guide.baseSteps, ...guide.requirements.flatMap((q) => q.steps)];
      const step = steps.find((x) => x.id === id)!;
      expect(step.title).toContain("Composio");
      expect(step.url).toBe(COMPOSIO_AUTH_CONFIGS_URL);
    }
  });
});

describe("customerNotes", () => {
  test("the hand-checked Slack guide leads with what was tested: the agent acts as the person who connected", () => {
    const notes = customerNotes(slack, chooseRoute(slack));
    expect(notes[0].text).toContain("posts under their name, not as a bot");
    expect(labelOf(notes[0].claim!, slack.sources)).toBe("tested");
    expect(notes.some((n) => n.text.includes("admin approval"))).toBe(true);
  });

  test("a managed route says whose name is on the consent screen", () => {
    const notes = customerNotes(google, chooseRoute(google));
    expect(notes.some((n) => n.text.startsWith("On Composio's app, your users approve Composio's app on the consent screen"))).toBe(true);
  });

  test("names what a full public launch adds to the path being shown", () => {
    const pilot = chooseRoute(slack, { audience: "testing", capability: "post", scale: "below" });
    expect(customerNotes(slack, pilot).some((n) => n.text.includes("Marketplace submission and review"))).toBe(true);
  });

  test("an own-app route makes no claim about Composio's consent screen", () => {
    expect(customerNotes(xero, chooseRoute(xero)).some((n) => n.text.includes("consent screen"))).toBe(false);
  });

  test("the model can't write customer notes: they aren't part of a draft", () => {
    expect("customerNotes" in ReportDraftSchema.shape).toBe(false);
  });
});

describe("markdown", () => {
  const url = "https://example.test/r/seed_slack?path=testing.post.below";

  test("carries the customer notes with their evidence label", () => {
    const md = toMarkdown(slack, "testing.post.below", url);
    expect(md).toContain("Before you promise this to a customer:");
    expect(md).toMatch(/posts under their name, not as a bot\..*\(tested\)/);
  });

  test("states the reader's goal instead of our assumption", () => {
    const md = toMarkdown(slack, "testing.post.below", url, "Post a message in my customers' workspaces");
    expect(md).toContain("Goal: Post a message in my customers' workspaces");
    expect(md).not.toContain("Assuming your agent will");
  });

  test("gives the link for the first action", () => {
    expect(toMarkdown(slack, "testing.post.below", url)).toContain(`(${COMPOSIO_AUTH_CONFIGS_URL})`);
  });
});
