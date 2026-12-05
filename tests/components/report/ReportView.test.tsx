import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReportView } from "@/components/report/ReportView";
import { evidenceSummary } from "@/lib/report/derive";
import { FINISH_LINE } from "@/lib/report/route";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);

describe("ReportView", () => {
  test("shows sections in reading order", () => {
    render(<ReportView report={google} />);
    const order = ["Your route", "Where this sits", "Paths compared", "What blocks you", "What we couldn't establish"];
    const headings = screen.getAllByRole("heading").map((h) => h.textContent ?? "");
    const idx = order.map((t) => headings.findIndex((h) => h.startsWith(t)));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  test("evidence strip shows the counts", () => {
    render(<ReportView report={google} />);
    const s = evidenceSummary(google);
    const strip = screen.getByTestId("evidence-strip");
    expect(strip).toHaveTextContent(`${s.documented} documented`);
    expect(strip).toHaveTextContent(`${s.community} community`);
    expect(strip).toHaveTextContent(`${s.unknown} couldn't establish`);
  });

  test("outgrow panel only appears when Composio manages the app", () => {
    const { unmount } = render(<ReportView report={google} />);
    expect(screen.queryByRole("heading", { name: /outgrow/i })).toBeInTheDocument();
    unmount();
    render(<ReportView report={xero} />);
    expect(screen.queryByRole("heading", { name: /outgrow/i })).not.toBeInTheDocument();
  });

  test("never shows internal terms", () => {
    const { container } = render(<ReportView report={google} />);
    expect(container.textContent).not.toMatch(/\b(gates?|axis|axes|ladders?|claims?)\b/i);
  });

  test("shows the finish line verbatim", () => {
    render(<ReportView report={google} />);
    expect(screen.getAllByText(FINISH_LINE).length).toBeGreaterThan(0);
  });

  test("corrections panel only when corrections exist", () => {
    const { unmount } = render(<ReportView report={google} />);
    expect(screen.queryByRole("heading", { name: /verified and corrected/i })).not.toBeInTheDocument();
    unmount();
    const withFix: ReportVersion = {
      ...google,
      corrections: [
        {
          agentSaid: "Brand verification takes 1 day",
          foundInstead: "It took 3 business days",
          basis: { kind: "tested", what: "Submitted brand verification", observed: "Approved after 3 days", at: "2026-12-06", performedBy: "human" },
          change: "Updated the wait to 2 to 3 days",
        },
      ],
    };
    render(<ReportView report={withFix} />);
    expect(screen.getByRole("heading", { name: /verified and corrected/i })).toBeInTheDocument();
  });
});
