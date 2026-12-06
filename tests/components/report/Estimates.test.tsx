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
    const card = screen.getByTestId("route-card");
    expect(card).toHaveTextContent("up to 12 weeks waiting for approval, plus 2 waits of unknown length");
    expect(card).not.toHaveTextContent("approval wait not established");
    expect(screen.getByText("Waiting on the provider").parentElement).toHaveTextContent("up to 12 weeks, plus 2 waits of unknown length");
  });

  test("the top card follows the path the reader picks, like the steps below it", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("button", { name: "Early customers in an unlisted pilot" }));
    const card = screen.getByTestId("route-card");
    expect(card).toHaveTextContent("80 min–4.5 hours of your time · 1 wait of unknown length");
    expect(card).not.toHaveTextContent("5–18 hours");
    expect(screen.getByText("Your time (our estimate)").parentElement).toHaveTextContent("80 min–4.5 hours");
  });
});

describe("counts match the lists", () => {
  test("open questions and statements we couldn't back up are counted apart", () => {
    const { open, unbacked } = splitUnknowns(slack.unknowns);
    expect([open.length, unbacked.length]).toEqual([6, 2]);
    render(<ReportClient report={slack} />);
    expect(screen.getByRole("link", { name: /6 open questions and 2 statements we couldn't back up/ })).toHaveAttribute("href", "#unknowns");
  });

  test("an estimate says when statements were left out of it", () => {
    render(<ReportClient report={slack} />);
    expect(screen.getByTestId("estimate-caveat")).toHaveTextContent("2 statements couldn't be confirmed and were left out of this estimate.");
  });

  test("with nothing removed there is no caveat, and 'nothing needs approval' is said plainly", () => {
    const clean: ReportVersion = { ...slack, unknowns: splitUnknowns(slack.unknowns).open };
    render(<ReportClient report={clean} />);
    expect(screen.queryByTestId("estimate-caveat")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Only your own workspace" }));
    expect(within(document.getElementById("blocks")!).getByText("Nothing on this path needs the provider's approval.")).toBeInTheDocument();
  });

  test("'nothing needs approval' is qualified when the fact-check removed statements", () => {
    render(<ReportClient report={slack} />);
    fireEvent.click(screen.getByRole("button", { name: "Only your own workspace" }));
    const blocks = document.getElementById("blocks")!;
    expect(blocks).toHaveTextContent("Nothing we could confirm on this path needs the provider's approval.");
    expect(blocks).toHaveTextContent("2 statements didn't hold up against their sources");
  });
});
