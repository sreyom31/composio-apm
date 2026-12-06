import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { FeaturedGuide } from "@/components/home/FeaturedGuide";
import { GuideList } from "@/components/home/GuideList";
import { OAuthExplainer } from "@/components/home/OAuthExplainer";
import { SearchForm } from "@/components/home/SearchForm";
import { ReportVersionSchema } from "@/lib/report/schema";
import slackJson from "../../../data/seeded/slack.json";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const slack = ReportVersionSchema.parse(slackJson);
const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);

describe("Featured guide", () => {
  test("shows one real answer: its verdict and the four-stop road, with a link to the guide", () => {
    render(<FeaturedGuide guide={slack} />);
    expect(screen.getByText("Your users can connect today")).toBeInTheDocument();
    const road = screen.getByTestId("road");
    for (const label of ["Today", "Your work", "Waiting on Slack", "Arrival"]) expect(road).toHaveTextContent(label);
    expect(screen.getByRole("link", { name: /open the slack guide/i })).toHaveAttribute("href", `/r/${slack.id}`);
    // The hand-check label stays visible on the example.
    expect(screen.getByText(/checked by hand/i)).toBeInTheDocument();
  });
});

describe("Guide list", () => {
  test("one row per guide, each a link with numbers and a rating that names its cause", () => {
    render(<GuideList guides={[xero, google]} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      const link = within(row).getByRole("link");
      expect(link.getAttribute("href")).toMatch(/^\/r\//);
      // Numbers and labels, not sentences: no row reads like a paragraph.
      expect((row.textContent ?? "").split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(14);
      expect(row).not.toHaveTextContent(/\bHard\b/);
    }
    expect(screen.getByRole("link", { name: /Google \(Gmail\)/ })).toHaveTextContent(/10 min today/);
  });

  test("hand-checked guides keep their label and come first", () => {
    render(<GuideList guides={[xero, { ...google, seeded: true }]} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Google (Gmail)");
    expect(rows[0]).toHaveTextContent(/checked by hand/i);
    expect(rows[1]).not.toHaveTextContent(/checked by hand/i);
    // The label sits with the name; the right-hand side holds only the rating.
    expect(within(rows[0]).getByTestId("row-rating")).not.toHaveTextContent(/checked by hand/i);
  });
});

describe("Search form", () => {
  test("one button; the optional goal field is always in view, not behind a toggle", () => {
    render(<SearchForm suggestions={["Gmail", "Slack"]} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /get the guide/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/what will your agent do/i)).toBeInTheDocument();
    expect(screen.queryByText(/add what your agent will do/i)).not.toBeInTheDocument();
  });

  test("suggests library apps as you type and says what opens instantly and how long the rest take", () => {
    const { container } = render(<SearchForm suggestions={["Gmail", "Slack"]} />);
    const input = screen.getByRole("combobox", { name: /which app/i });
    const list = container.querySelector(`datalist#${input.getAttribute("list")}`);
    expect([...(list?.querySelectorAll("option") ?? [])].map((o) => o.getAttribute("value"))).toEqual(["Gmail", "Slack"]);
    expect(screen.getByText(/open instantly/)).toHaveTextContent(/2–5 min/);
  });

  test("an empty submit says what to enter and starts nothing", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    render(<SearchForm suggestions={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /get the guide/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an app name or website.");
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("OAuth explainer", () => {
  test("is folded to one line; the three layers open on click", () => {
    const { container } = render(<OAuthExplainer />);
    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(within(details as HTMLElement).getByText(/what's an oauth app/i)).toBeInTheDocument();
    expect(details).toHaveTextContent("Your Composio auth config");
  });
});
