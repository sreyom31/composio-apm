import { describe, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Feed } from "@/components/room/Feed";
import { formatElapsed } from "@/components/room/Room";
import type { RunEvent } from "@/lib/store/types";

const events: RunEvent[] = [
  { seq: 1, at: "2026-12-06T10:00:00Z", type: "stage", message: "Identifying the app", data: { stage: "resolve", status: "start" } },
  { seq: 2, at: "2026-12-06T10:00:02Z", type: "source", message: "Read OAuth 2.0 overview", data: { id: "S1", url: "https://developer.xero.com/documentation/oauth2/overview", kind: "official" } },
  { seq: 3, at: "2026-12-06T10:00:05Z", type: "warning", message: "Docs and forum disagree on review time" },
];

describe("Feed", () => {
  test("one line per thing that happened: stages are left to the progress bar, a page read is one link", () => {
    render(<Feed events={events} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByText("Identifying the app")).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Read OAuth 2\.0 overview/ });
    expect(link).toHaveAttribute("href", "https://developer.xero.com/documentation/oauth2/overview");
    // The address is not printed a second time next to the title.
    expect(screen.queryByText(/developer\.xero\.com/)).not.toBeInTheDocument();
    expect(screen.getByText("Docs and forum disagree on review time")).toBeInTheDocument();
  });

  test("a page read without a title shows its short address once", () => {
    const run: RunEvent[] = [{ seq: 1, at: "2026-12-06T10:00:00Z", type: "source", message: "Read https://developer.todoist.com/api/v1/webhooks.md", data: { id: "S1", url: "https://developer.todoist.com/api/v1/webhooks.md", kind: "official" } }];
    render(<Feed events={run} />);
    expect(screen.getByRole("link")).toHaveTextContent("Read developer.todoist.com/api/v1/webhooks");
    expect(screen.getAllByText(/todoist\.com/)).toHaveLength(1);
  });

  test("a research note shows its first sentence, marked unchecked; the rest opens on click", () => {
    const run: RunEvent[] = [
      { seq: 1, at: "2026-12-06T10:00:00Z", type: "finding", message: "Todoist explicitly permits sharing an integration with users without certification. Certification is an optional directory listing, with a target of 10 business days.", data: { sourceIds: ["S1"] } },
    ];
    const { container } = render(<Feed events={run} />);
    const note = container.querySelector("details");
    expect(note?.querySelector("summary")).toHaveTextContent("Todoist explicitly permits sharing an integration with users without certification.");
    expect(note?.querySelector("summary")).not.toHaveTextContent("Certification is an optional");
    expect(note).toHaveTextContent("Certification is an optional directory listing");
    expect(note).toHaveTextContent(/not checked yet/i);
  });

  test("a research warning that cites sources folds the same way, and keeps its warning colour", () => {
    const run: RunEvent[] = [
      { seq: 1, at: "2026-12-06T10:00:00Z", type: "warning", message: "Historical scope guidance conflicts with the current scope. An August 2025 support reply suggested a looked-up value; the current docs list a different scope.", data: { sourceIds: ["S1", "S2"] } },
    ];
    const { container } = render(<Feed events={run} />);
    const summary = container.querySelector("details summary");
    expect(summary).toHaveTextContent("Historical scope guidance conflicts with the current scope.");
    expect(summary).not.toHaveTextContent("August 2025");
    expect(summary?.className).toMatch(/amber/);
    expect(container.querySelector("details")).toHaveTextContent("An August 2025 support reply");
  });

  test("on small screens only the latest three events show until you ask for all", () => {
    const many: RunEvent[] = Array.from({ length: 6 }, (_, i) => ({ seq: i + 1, at: "2026-12-06T10:00:00Z", type: "warning", message: `Warning ${i + 1}` }));
    render(<Feed events={many} />);
    const hidden = screen.getAllByRole("listitem").filter((li) => li.className.includes("hidden lg:flex"));
    expect(hidden).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Show all 6 updates" }));
    expect(screen.getAllByRole("listitem").filter((li) => li.className.includes("hidden lg:flex"))).toHaveLength(0);
  });
});

describe("pages the agent couldn't read", () => {
  test("fold into one line with the count, wherever they fall in the log", () => {
    const run: RunEvent[] = [
      { seq: 1, at: "2026-12-06T10:00:00Z", type: "source", message: "Read App manifest", data: { id: "S1", url: "https://developers.miro.com/docs/app-manifest", kind: "official" } },
      { seq: 2, at: "2026-12-06T10:00:01Z", type: "warning", message: "Page had no readable text: https://www.reddit.com/r/miro/a/" },
      { seq: 3, at: "2026-12-06T10:00:02Z", type: "finding", message: "Review takes 8 to 12 weeks", data: { sourceIds: ["S1"] } },
      { seq: 4, at: "2026-12-06T10:00:03Z", type: "warning", message: "Page had no readable text: https://help.miro.com/b" },
      { seq: 5, at: "2026-12-06T10:00:04Z", type: "warning", message: "Research time budget reached; writing the guide from what we found." },
    ];
    render(<Feed events={run} />);
    const folded = screen.getByTestId("unread-pages");
    expect(folded).toHaveTextContent("2 pages couldn't be read");
    expect(folded).toHaveTextContent("https://help.miro.com/b");
    expect(screen.queryByText(/Page had no readable text/)).not.toBeInTheDocument();
    // Other warnings still stand on their own.
    expect(screen.getByText("Research time budget reached; writing the guide from what we found.")).toBeInTheDocument();
  });
});

describe("formatElapsed", () => {
  test("minutes and seconds against the real range of run times", () => {
    expect(formatElapsed(187)).toBe("3:07 · runs take 2–5 min");
    expect(formatElapsed(5)).toBe("0:05 · runs take 2–5 min");
  });
});
