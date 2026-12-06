import fs from "node:fs";
import { beforeEach, describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ReportClient } from "@/components/report/ReportClient";
import { computePaths, splitUnknowns } from "@/lib/report/derive";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";

const slack = ReportVersionSchema.parse(JSON.parse(fs.readFileSync("data/seeded/slack.json", "utf8")));

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/r/seed_slack");
});

describe("one estimate per page", () => {
  test("the Marketplace path states the review time Slack publishes instead of 'unknown'", () => {
    const p = computePaths(slack).find((x) => x.choices.audience === "public")!;
    expect(p.wait).toBe("unknown");
    expect(p.waitKnown.max).toBe(84);
    expect(p.waitOpen).toBe(2);
    render(<ReportClient report={slack} />);
    const road = screen.getByTestId("road");
    expect(road).toHaveTextContent("Waiting on SlackUp to 12 weeks+ 2 steps with no set timeline");
    const section = document.getElementById("road")!;
    expect(section).not.toHaveTextContent("approval wait not established");
    expect(section).not.toHaveTextContent(/\bunknown\b/i);
  });

  test("the road follows the path the reader picks, like the steps below it", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("button", { name: "Early customers in an unlisted pilot" }));
    const road = screen.getByTestId("road");
    expect(road).toHaveTextContent("Your work80 min–4.5 hours8 steps · agent can do 2");
    expect(road).toHaveTextContent("Waiting on SlackNo set timeline1 step waits on someone else");
    expect(road).not.toHaveTextContent("5–18 hours");
    expect(screen.getByTestId("lanes")).toHaveTextContent("0 of 8 done");
  });
});

describe("the rating and the waits it can't time", () => {
  test("the Marketplace path is rated 'Long review' on its published review, and names the two steps with no timeline", () => {
    render(<ReportClient report={slack} />);
    const road = document.getElementById("road")!;
    expect(within(road).getAllByText("Long review")[0]).toHaveAttribute("title", "The provider's review takes two weeks or more.");
    expect(screen.queryByText("Unclear")).not.toBeInTheDocument();
    expect(within(road).getByTestId("untimed-steps")).toHaveTextContent(
      "No set timeline for: Confirm what authorizes your pilot before charging; Recruit pilot workspaces and verify real usage.",
    );
  });

  test("a step that waits on someone with no timeline says so in words", () => {
    render(<ReportClient report={slack} />);
    expect(screen.getAllByText("+ a wait with no set timeline").length).toBe(2);
    expect(screen.queryByText(/unknown waiting/)).not.toBeInTheDocument();
  });

  test("a path with nothing untimed names no steps", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("button", { name: "Only your own workspace" }));
    expect(screen.queryByTestId("untimed-steps")).not.toBeInTheDocument();
  });
});

describe("counts match the lists", () => {
  test("open questions and statements we couldn't back up are counted apart", () => {
    const { open, unbacked } = splitUnknowns(slack.unknowns);
    expect([open.length, unbacked.length]).toEqual([6, 2]);
    render(<ReportClient report={slack} />);
    const line = screen.getByTestId("trust-line");
    expect(within(line).getByRole("link", { name: "6 open questions" })).toHaveAttribute("href", "#unknowns");
    expect(within(line).getByRole("link", { name: "2 statements we couldn't back up" })).toHaveAttribute("href", "#unknowns");
    // The folded section says the same two numbers, and the link opens it.
    const section = document.getElementById("unknowns")!;
    expect(section.querySelector("summary")).toHaveTextContent("6 open · 2 statements we couldn't back up");
    fireEvent.click(within(line).getByRole("link", { name: "6 open questions" }));
    expect(section).toHaveAttribute("open");
  });

  test("an estimate says when statements were left out of it", () => {
    render(<ReportClient report={slack} />);
    expect(screen.getByTestId("estimate-caveat")).toHaveTextContent("2 statements couldn't be confirmed and were left out of the estimate.");
  });

  test("with nothing removed there is no caveat, and 'nothing needs approval' is said plainly", () => {
    const clean: ReportVersion = { ...slack, unknowns: splitUnknowns(slack.unknowns).open };
    render(<ReportClient report={clean} />);
    expect(screen.queryByTestId("estimate-caveat")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Only your own workspace" }));
    expect(screen.getByTestId("no-approval")).toHaveTextContent("Nothing on this path needs Slack's approval.");
  });

  test("'nothing needs approval' is qualified when the fact-check removed statements", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("button", { name: "Only your own workspace" }));
    expect(screen.getByTestId("no-approval")).toHaveTextContent("Nothing we could confirm on this path needs Slack's approval.");
    expect(screen.getByTestId("estimate-caveat")).toBeInTheDocument();
  });
});

describe("registration sheet", () => {
  test("long one-line artifacts wrap and the disclosure can shrink, so opening it never widens the page", () => {
    render(<ReportClient report={slack} />);
    const sheet = document.getElementById("sheet")!;
    expect(sheet.className).toContain("min-w-0");
    const blocks = sheet.querySelectorAll("pre");
    expect(blocks.length).toBe(slack.artifacts.length);
    for (const pre of blocks) expect(pre.className).toContain("whitespace-pre-wrap");
  });
});
