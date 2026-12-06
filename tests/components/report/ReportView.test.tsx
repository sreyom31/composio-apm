import { describe, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ReportView } from "@/components/report/ReportView";
import { evidenceSummary } from "@/lib/report/derive";
import { FINISH_LINE } from "@/lib/report/route";
import { ReportVersionSchema, type ReportVersion } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import xeroJson from "../../fixtures/xero-like.json";

const google = ReportVersionSchema.parse(googleJson);
const xero = ReportVersionSchema.parse(xeroJson);

describe("ReportView", () => {
  test("links back to the home page, where the library and other guides are", () => {
    render(<ReportView report={google} />);
    expect(screen.getByRole("link", { name: "← All guides" })).toHaveAttribute("href", "/");
  });

  test("a draft inside the live investigation has no second back link (the sidebar has one)", () => {
    render(<ReportView report={google} draft />);
    expect(screen.queryByRole("link", { name: "← All guides" })).not.toBeInTheDocument();
  });

  test("shows sections in reading order", () => {
    render(<ReportView report={google} />);
    const order = ["Your route", "Your own Google (Gmail) app", "Steps", "What could slow you down", "What we couldn't establish"];
    const headings = screen.getAllByRole("heading").map((h) => h.textContent ?? "");
    const idx = order.map((t) => headings.findIndex((h) => h.startsWith(t)));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  test("one plain trust line replaces the coloured counts, below the answer", () => {
    render(<ReportView report={google} />);
    const s = evidenceSummary(google);
    const line = screen.getByTestId("trust-line");
    expect(line).toHaveTextContent(`${s.documented} statements from the provider's docs`);
    expect(line).toHaveTextContent(`${google.unknowns.length} open question`);
    expect(screen.queryByTestId("evidence-strip")).not.toBeInTheDocument();
  });

  test("the label legend explains all four labels, Unverified included", () => {
    render(<ReportView report={google} />);
    const legend = screen.getByTestId("label-legend");
    for (const l of ["Tested", "Documented", "Community-reported", "Unverified"]) expect(legend).toHaveTextContent(l);
  });

  test("route card shows both the managed start and your own app's effort when Composio manages the app", () => {
    render(<ReportView report={google} />);
    const card = screen.getByTestId("route-card");
    expect(card).toHaveTextContent("Start now with Composio's app");
    expect(card).toHaveTextContent("Your own Google (Gmail) app");
  });

  test("route card leads with the API key when Composio connects the app with keys only", () => {
    const k: ReportVersion = { ...xero, composio: { ...xero.composio, managed: "no", authSchemes: ["API_KEY"] } };
    render(<ReportView report={k} />);
    const card = screen.getByTestId("route-card");
    expect(card).toHaveTextContent("Start now with an API key");
    expect(card).toHaveTextContent("Your own Xero OAuth app, if you ever need it");
  });

  test("route card notes the API-key option when Composio accepts OAuth or a key", () => {
    const k: ReportVersion = { ...xero, composio: { ...xero.composio, managed: "no", authSchemes: ["OAUTH2", "API_KEY"] } };
    render(<ReportView report={k} />);
    expect(screen.getByTestId("route-card")).toHaveTextContent("Composio also accepts an API key for Xero.");
  });

  test("outgrow reasons only appear when Composio manages the app", () => {
    const { unmount } = render(<ReportView report={google} />);
    expect(screen.getByText(/When you'd want your own app/)).toBeInTheDocument();
    unmount();
    render(<ReportView report={xero} />);
    expect(screen.queryByText(/When you'd want your own app/)).not.toBeInTheDocument();
  });

  test("reference material is collapsed", () => {
    const { container } = render(<ReportView report={google} />);
    const summaries = [...container.querySelectorAll("details:not([open]) > summary")].map((s) => s.textContent ?? "");
    for (const t of ["How the pieces fit", "Registration sheet", "Sources"]) expect(summaries.some((x) => x.includes(t))).toBe(true);
  });

  test("picking an answer to an option question switches the steps", () => {
    render(<ReportView report={google} />);
    const group = screen.getByRole("group", { name: "Who will use it" });
    fireEvent.click(within(group).getByRole("button", { name: /Testing/ }));
    expect(screen.getByRole("heading", { name: /^Steps/ })).toHaveTextContent("Testing");
  });

  test("a path with nothing to say about slow-downs doesn't list empty items", () => {
    const noBody: ReportVersion = {
      ...google,
      requirements: google.requirements.map((r) => ({ ...r, condition: undefined, cost: undefined, rejectionReasons: undefined })),
    };
    const { container } = render(<ReportView report={noBody} />);
    expect(container.querySelector("#blocks li")).toBeNull();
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
