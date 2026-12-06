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
    expect(screen.getByRole("textbox", { name: "What will your agent do in this app?" })).toHaveValue(goal);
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
    expect(screen.getByRole("heading", { name: "Steps for your own Slack app" })).toBeInTheDocument();
    // One dark button on the whole page: the first action.
    expect(document.querySelectorAll("a.bg-zinc-900").length).toBe(1);
  });

  test("'Next' appears once the reader starts on their own app", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Done: Prepare the smallest working manifest" }));
    expect(screen.getByText("Next").closest("li")).toHaveTextContent("Create the app in your development workspace");
  });

  test("watch-outs are one line each, the tested fact first, with the full statement and its evidence behind a click", () => {
    render(<ReportClient report={slack} />);
    const rows = [...screen.getByTestId("watch-outs").querySelectorAll(":scope > li")];
    const first = rows[0].querySelector("details")!;
    expect(first.querySelector("summary")).toHaveTextContent("TestedPosts as the person who connected, not as a bot");
    expect(first).not.toHaveAttribute("open");
    expect(first).toHaveTextContent("posts under their name, not as a bot");
    expect(within(first).getByRole("button", { name: "Tested" })).toBeInTheDocument();
    expect(rows[1].querySelector("summary")).toHaveTextContent("DocumentedYour customer's Slack admin may have to approve the app");
    expect(rows[2].querySelector("summary")).toHaveTextContent("ComposioThe consent screen shows Composio's app, not yours");
    expect(screen.getByRole("link", { name: /What we tested, and where the agent was wrong \(3\)/ })).toHaveAttribute("href", "#corrections");
  });

  test("the road puts the whole journey on one line", () => {
    render(<ReportClient report={slack} />);
    const road = screen.getByTestId("road");
    for (const t of ["Today", "10 min", "Your work", "5–18 hours", "15 steps · agent can do 4", "Waiting on Slack", "Up to 12 weeks", "Arrival", "Approved and live"]) expect(road).toHaveTextContent(t);
  });

  test("steps are grouped into phases and count who does what", () => {
    render(<ReportClient report={slack} />);
    expect(screen.getByTestId("lanes")).toHaveTextContent("0 of 15 done · You 11 · Agent 4");
    const detail = document.getElementById("detail")!;
    expect(detail).toHaveTextContent("Build and connect the app");
    expect(detail).toHaveTextContent("Marketplace submission and review");
    fireEvent.click(screen.getByRole("checkbox", { name: "Done: Prepare the smallest working manifest" }));
    expect(screen.getByTestId("lanes")).toHaveTextContent("1 of 15 done");
  });

  test("the copy button says who it is for", () => {
    render(<ReportClient report={slack} />);
    expect(screen.getByRole("button", { name: "Copy for your agent" })).toBeInTheDocument();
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
