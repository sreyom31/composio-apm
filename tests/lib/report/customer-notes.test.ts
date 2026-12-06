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

describe("the answer for a skimmer", () => {
  test("a managed app: connect today, on Composio's app", () => {
    expect(chooseRoute(slack).verdict).toEqual({ tone: "go", title: "Your users can connect today", detail: "About 10 min on Composio's Slack app. Nothing to register." });
  });

  test("no managed app: you need your own, with no mention of Composio's", () => {
    const v = chooseRoute(xero).verdict;
    expect(v.tone).toBe("own");
    expect(v.title).toBe("You need your own Xero OAuth app");
    expect(v.detail).not.toMatch(/managed/i);
  });

  test("a provider we couldn't confirm is a question, not an answer", () => {
    const v = chooseRoute({ ...xero, status: { testing: "unconfirmed", launch: "unconfirmed" } }).verdict;
    expect(v.tone).toBe("ask");
    expect(v.title).toContain("Not confirmed");
  });
});

describe("customerNotes", () => {
  test("the hand-checked Slack guide leads with what was tested: the agent acts as the person who connected", () => {
    const notes = customerNotes(slack, chooseRoute(slack));
    expect(notes[0].title).toBe("Posts as the person who connected, not as a bot");
    expect(notes[0].detail).toContain("posts under their name, not as a bot");
    expect(labelOf(notes[0].claim!, slack.sources)).toBe("tested");
    expect(notes[1].title).toBe("Your customer's Slack admin may have to approve the app");
    expect(notes[1].detail).toContain("admin approval");
  });

  test("a managed route says whose name is on the consent screen", () => {
    const notes = customerNotes(google, chooseRoute(google));
    const consent = notes.find((n) => n.title === "The consent screen shows Composio's app, not yours");
    expect(consent?.detail).toContain("your users approve Composio's app, not one with your name");
  });

  test("names what a full public launch adds to the path being shown", () => {
    const pilot = chooseRoute(slack, { audience: "testing", capability: "post", scale: "below" });
    const launch = customerNotes(slack, pilot).find((n) => n.title === "A full public launch needs more than this path");
    expect(launch?.detail).toContain("Marketplace submission and review");
  });

  test("an own-app route makes no claim about Composio's consent screen", () => {
    expect(customerNotes(xero, chooseRoute(xero)).some((n) => n.title.includes("consent screen"))).toBe(false);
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
