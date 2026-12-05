import { beforeEach, describe, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ReportClient } from "@/components/report/ReportClient";
import { ReportVersionSchema } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);

beforeEach(() => localStorage.clear());

describe("progress", () => {
  test("ticking a step persists and moves the Next marker", () => {
    const { unmount } = render(<ReportClient report={google} />);
    const box = screen.getByRole("checkbox", { name: "Done: Create a Google Cloud project" });
    fireEvent.click(box);
    expect(JSON.parse(localStorage.getItem("progress:fixture-google:public.read-inbox") ?? "[]")).toContain("create-project");
    unmount();

    render(<ReportClient report={google} />);
    expect(screen.getByRole("checkbox", { name: "Done: Create a Google Cloud project" })).toBeChecked();
    const next = screen.getByText("Next");
    expect(next.closest("li")).toHaveTextContent("Configure the OAuth consent screen");
  });

  test("selecting a path updates the URL", () => {
    render(<ReportClient report={google} />);
    fireEvent.click(screen.getAllByRole("button", { name: /Testing \(up to 100 test users\)/ })[0]);
    expect(window.location.search).toContain("path=testing.sign-in");
  });
});
