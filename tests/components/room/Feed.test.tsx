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
  test("renders every event with source chips", () => {
    render(<Feed events={events} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    const link = screen.getByRole("link", { name: /developer\.xero\.com/ });
    expect(link).toHaveAttribute("href", "https://developer.xero.com/documentation/oauth2/overview");
    expect(screen.getByText("Docs and forum disagree on review time")).toBeInTheDocument();
  });

  test("on small screens only the latest three events show until you ask for all", () => {
    const many: RunEvent[] = Array.from({ length: 6 }, (_, i) => ({ seq: i + 1, at: "2026-12-06T10:00:00Z", type: "finding", message: `Finding ${i + 1}` }));
    render(<Feed events={many} />);
    const hidden = screen.getAllByRole("listitem").filter((li) => li.className.includes("hidden lg:flex"));
    expect(hidden).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Show all 6 updates" }));
    expect(screen.getAllByRole("listitem").filter((li) => li.className.includes("hidden lg:flex"))).toHaveLength(0);
  });
});

describe("formatElapsed", () => {
  test("minutes and seconds against the usual run time", () => {
    expect(formatElapsed(187)).toBe("3:07 of about 4 min");
    expect(formatElapsed(5)).toBe("0:05 of about 4 min");
  });
});
