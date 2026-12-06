import { describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { LibraryList } from "@/components/home/LibraryList";
import type { Target } from "@/lib/library";

const targets: Target[] = [
  { slug: "airtable", name: "Airtable", category: "projects", composioToolkit: "airtable", managed: true },
  { slug: "linear", name: "Linear", category: "projects", composioToolkit: "linear", managed: true },
  { slug: "vercel", name: "Vercel", category: "dev-tools", composioToolkit: "vercel", managed: false },
  { slug: "gmail", name: "Gmail", category: "email", composioToolkit: "gmail", managed: true },
];
const status = { linear: "generated", gmail: "verified" } as const;

describe("LibraryList", () => {
  test("apps with a guide come first, hand-checked ones before generated ones", () => {
    render(<LibraryList targets={targets} status={status} />);
    const names = within(screen.getByRole("list", { name: "Apps" })).getAllByRole("listitem").map((li) => li.querySelector("p")?.textContent);
    expect(names).toEqual(["Gmail", "Linear", "Airtable", "Vercel"]);
  });

  test("opening and generating read differently, and generating says how long it takes", () => {
    render(<LibraryList targets={targets} status={status} />);
    expect(screen.getAllByRole("link", { name: "Open guide" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Generate · ~4 min" })).toHaveLength(2);
  });

  test("category filters use readable names", () => {
    render(<LibraryList targets={targets} status={status} />);
    expect(screen.getByRole("button", { name: "Dev tools" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "dev-tools" })).not.toBeInTheDocument();
  });

  test("a filter shows only apps that already have a guide", () => {
    render(<LibraryList targets={targets} status={status} />);
    fireEvent.click(screen.getByRole("button", { name: "Has a guide" }));
    expect(within(screen.getByRole("list", { name: "Apps" })).getAllByRole("listitem")).toHaveLength(2);
  });
});
