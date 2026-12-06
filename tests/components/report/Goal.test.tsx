import fs from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ReportClient } from "@/components/report/ReportClient";
import { COMPOSIO_AUTH_CONFIGS_URL } from "@/lib/report/route";
import { ReportVersionSchema } from "@/lib/report/schema";

const slack = ReportVersionSchema.parse(JSON.parse(fs.readFileSync("data/seeded/slack.json", "utf8")));
const goal = "Post a message in a channel in my customers' Slack workspaces";

function mockIntent(body: unknown, status = 200) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/r/seed_slack");
});
afterEach(() => vi.unstubAllGlobals());

describe("a goal from the home page", () => {
  test("is matched to a researched path without a new investigation, and shown as the reader's goal", async () => {
    // What the mapper really returned for this goal: no path has scale "ready", so the nearest one is used.
    const fetchMock = mockIntent({ choices: { audience: "public", capability: "post", scale: "ready" } });
    render(<ReportClient report={slack} goal={goal} />);
    const line = screen.getByTestId("goal-line");
    expect(line).toHaveTextContent(`Your goal: “${goal}”`);
    expect(line).not.toHaveTextContent("Assuming your agent will");

    await waitFor(() => expect(screen.getByTestId("goal-line")).toHaveTextContent("Closest path in this guide:"));
    expect(screen.getByTestId("goal-line")).toHaveTextContent("Post to a channel");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/reports/seed_slack/intent", expect.objectContaining({ method: "POST" }));
    expect(screen.getByRole("button", { name: "Post to a channel" })).toHaveAttribute("aria-pressed", "true");
    const params = new URLSearchParams(window.location.search);
    expect(params.get("path")).toBe("public.post.below");
    expect(params.get("goal")).toBe(goal);
  });

  test("a shared link that already has its path shows the goal and doesn't match again", () => {
    const fetchMock = mockIntent({});
    render(<ReportClient report={slack} goal={goal} pathId="testing.post.below" />);
    expect(screen.getByTestId("goal-line")).toHaveTextContent(`Your goal: “${goal}”`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("a goal the research doesn't cover says so and offers the 4-minute investigation as a choice", async () => {
    mockIntent({ notCovered: true });
    render(<ReportClient report={slack} goal="Transcribe huddles" />);
    await waitFor(() => expect(screen.getByTestId("goal-line")).toHaveTextContent("doesn't cover that goal"));
    expect(screen.getByRole("button", { name: /Re-investigate with this goal \(about 4 min\)/ })).toBeInTheDocument();
  });

  test("Change opens with the current goal filled in", async () => {
    mockIntent({ choices: { audience: "testing", capability: "post", scale: "below" } });
    render(<ReportClient report={slack} goal={goal} />);
    await waitFor(() => expect(screen.getByTestId("goal-line")).toHaveTextContent("Showing the path for:"));
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByRole("textbox", { name: "What should your agent do for your users?" })).toHaveValue(goal);
  });
});

describe("the first screen of a guide that starts on Composio's app", () => {
  test("has one first action, a link to Composio, and no competing 'Next' or 'Start first'", () => {
    render(<ReportClient report={slack} />);
    const card = screen.getByTestId("route-card");
    const action = within(card).getByTestId("first-action");
    expect(action).toHaveAttribute("href", COMPOSIO_AUTH_CONFIGS_URL);
    expect(action).toHaveTextContent("Open Composio auth configs");
    expect(screen.queryByText("Next")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Start first:/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Steps for your own Slack app/ })).toBeInTheDocument();
  });

  test("'Next' appears once the reader starts on their own app", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Done: Prepare the smallest working manifest" }));
    expect(screen.getByText("Next").closest("li")).toHaveTextContent("Create the app in your development workspace");
  });

  test("says what the developer's customers will run into, with the tested fact first", () => {
    render(<ReportClient report={slack} />);
    const notes = within(screen.getByTestId("route-card")).getByTestId("customer-notes");
    expect(notes).toHaveTextContent("Before you promise this to a customer");
    const items = within(notes).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("posts under their name, not as a bot");
    expect(within(items[0]).getByRole("button", { name: "Tested" })).toBeInTheDocument();
    expect(notes).toHaveTextContent("admin approval");
    expect(within(notes).getByRole("link", { name: /What we tested, and where the agent was wrong \(3\)/ })).toHaveAttribute("href", "#corrections");
  });
});

describe("a guide the agent wrote alone", () => {
  const generated = { ...slack, id: "r_generated", seeded: false, corrections: undefined, customerNotes: undefined, intent: goal };

  test("points to the hand-checked guide and states the goal it was written for", () => {
    render(<ReportClient report={generated} handChecked={{ id: "seed_slack", checkedAt: "2026-12-06T12:00:00.000Z", corrections: 3 }} />);
    const notice = screen.getByTestId("hand-checked-notice");
    expect(notice).toHaveTextContent("corrected 3 things the agent got wrong");
    expect(within(notice).getByRole("link", { name: "Open the hand-checked guide" })).toHaveAttribute("href", `/r/seed_slack?goal=${encodeURIComponent(goal)}`);
    expect(screen.getByTestId("goal-line")).toHaveTextContent(`Written for the goal: “${goal}”`);
  });

  test("a hand-checked guide shows no such notice", () => {
    render(<ReportClient report={slack} />);
    expect(screen.queryByTestId("hand-checked-notice")).not.toBeInTheDocument();
  });
});
