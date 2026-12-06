import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { Overview } from "@/components/home/Overview";
import { ReportVersionSchema } from "@/lib/report/schema";
import { libraryStats } from "@/lib/report/stats";
import slackJson from "../../../data/seeded/slack.json";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const stats = libraryStats([slackJson, googleJson, xeroJson].map((j) => ReportVersionSchema.parse(j)));

describe("Overview", () => {
  test("leads with numbers, then one plain finding", () => {
    render(<Overview stats={stats} />);
    expect(screen.getByTestId("stat-total")).toHaveTextContent("3");
    expect(screen.getByTestId("stat-today")).toHaveTextContent("2");
    expect(screen.getByTestId("finding")).toHaveTextContent("2 of 3 apps");
  });

  test("each long wait links to its guide; ratings name their cause", () => {
    render(<Overview stats={stats} />);
    expect(screen.getByRole("link", { name: /Slack/ })).toHaveAttribute("href", `/r/${stats.longestWaits.find((w) => w.name === "Slack")?.id}`);
    expect(screen.queryByText(/^Hard$/)).not.toBeInTheDocument();
  });

  test("says where the numbers come from and that they're the agent's unless checked by hand", () => {
    render(<Overview stats={stats} />);
    expect(screen.getByTestId("overview-basis")).toHaveTextContent(/1 checked by hand/);
  });
});
