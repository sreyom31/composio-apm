import { describe, expect, test, vi } from "vitest";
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
  test("repeated rows the agent wrote (two 'OAuth scope' fields, say) all render, with no duplicate-key error", () => {
    const twice = <T,>(xs: T[]) => (xs.length ? [...xs, xs[0]] : xs);
    const r: ReportVersion = {
      ...google,
      registrationSheet: [...google.registrationSheet, { field: "OAuth scope", value: "a" }, { field: "OAuth scope", value: "b" }],
      artifacts: twice(google.artifacts),
      unknowns: twice(google.unknowns),
      composio: { ...google.composio, outgrowReasons: twice(google.composio.outgrowReasons ?? []) },
    };
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ReportView report={r} />);
    const keyErrors = err.mock.calls.filter((c) => c.some((a) => String(a).includes("same key")));
    err.mockRestore();
    expect(keyErrors).toEqual([]);
    expect(screen.getAllByRole("rowheader", { name: "OAuth scope" }).length).toBeGreaterThanOrEqual(2);
  });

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
    // The answer, the road for the chosen path, what can bite, the checklist, then the folded reference material.
    const order = ["Your users can connect today", "Road to your own Google (Gmail) app", "Watch out", "Steps", "Behind this guide"];
    const headings = screen.getAllByRole("heading").map((h) => h.textContent ?? "");
    const idx = order.map((t) => headings.findIndex((h) => h.startsWith(t)));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
  });

  test("how the guide was checked is a row of counts under the title", () => {
    render(<ReportView report={google} />);
    const s = evidenceSummary(google);
    const line = screen.getByTestId("trust-line");
    expect(line).toHaveTextContent(`${s.documented} from the provider's docs`);
    expect(line).toHaveTextContent(`${google.unknowns.length} open question`);
    expect(within(line).getByRole("link", { name: /open question/ })).toHaveAttribute("href", "#unknowns");
  });

  test("the label legend explains all four labels, Unverified included", () => {
    render(<ReportView report={google} />);
    const legend = screen.getByTestId("label-legend");
    for (const l of ["Tested", "Documented", "Community-reported", "Unverified"]) expect(legend).toHaveTextContent(l);
  });

  test("when Composio manages the app, the answer is 'connect today' and the road starts there before your own app's work", () => {
    render(<ReportView report={google} />);
    const card = screen.getByTestId("route-card");
    expect(card).toHaveTextContent("Your users can connect today");
    expect(card).toHaveTextContent("About 10 min on Composio's Google (Gmail) app.");
    const stops = within(screen.getByTestId("road")).getAllByRole("listitem").map((li) => li.textContent ?? "");
    expect(stops.filter(Boolean).map((t) => t.split(/(?=[A-Z0-9])/)[0])).toEqual(["Today", "Your work", "Waiting on ", "Arrival"]);
    expect(screen.getByTestId("road")).toHaveTextContent("On Composio's app");
  });

  test("the answer leads with the API key when Composio connects the app with keys only", () => {
    const k: ReportVersion = { ...xero, composio: { ...xero.composio, managed: "no", authSchemes: ["API_KEY"] } };
    render(<ReportView report={k} />);
    const card = screen.getByTestId("route-card");
    expect(card).toHaveTextContent("Your users can connect today");
    expect(card).toHaveTextContent("with an API key");
    expect(screen.getByTestId("road")).toHaveTextContent("With an API key");
  });

  test("an app that needs its own OAuth app says so in the headline, and its road has no 'Today' stop", () => {
    render(<ReportView report={xero} />);
    expect(screen.getByTestId("route-card")).toHaveTextContent("You need your own Xero OAuth app");
    expect(screen.getByRole("heading", { name: "Road to launch" })).toBeInTheDocument();
    expect(screen.getByTestId("road")).not.toHaveTextContent("Today");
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

  test("picking an answer to an option question switches the road and the steps", () => {
    render(<ReportView report={google} />);
    const before = { road: screen.getByTestId("road").textContent, lanes: screen.getByTestId("lanes").textContent };
    const group = screen.getByRole("group", { name: "Who will use it" });
    fireEvent.click(within(group).getByRole("button", { name: /Testing/ }));
    expect(within(group).getByRole("button", { name: /Testing/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("road").textContent).not.toBe(before.road);
    expect(screen.getByTestId("lanes").textContent).not.toBe(before.lanes);
  });

  test("the finer questions and the side-by-side table are one click away, with the current choice in view", () => {
    const { container } = render(<ReportView report={google} />);
    const more = container.querySelector("#paths details")!;
    expect(more).not.toHaveAttribute("open");
    expect(more.querySelector("summary")).toHaveTextContent(/compare all \d+ paths/i);
    expect(within(more as HTMLElement).getByRole("table")).toBeInTheDocument();
  });

  test("a step is one line; its reason and link open on click", () => {
    const { container } = render(<ReportView report={google} />);
    const first = container.querySelector("#detail li details")!;
    expect(first).not.toHaveAttribute("open");
    expect(first.querySelector("summary")).toHaveTextContent(google.baseSteps[0].title);
    expect(first.querySelector("summary")).toHaveTextContent(/You|Agent/);
    expect(first.querySelector("summary")).not.toHaveTextContent(google.baseSteps[0].why.text);
  });

  test("a path with nothing to say about slow-downs doesn't list empty items", () => {
    const noBody: ReportVersion = {
      ...google,
      requirements: google.requirements.map((r) => ({ ...r, condition: undefined, cost: undefined, rejectionReasons: undefined })),
    };
    render(<ReportView report={noBody} />);
    expect(screen.queryByText("Requirement")).not.toBeInTheDocument();
    expect(screen.getByTestId("no-approval")).toHaveTextContent("Nothing on this path needs Google (Gmail)'s approval.");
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
    expect(document.getElementById("corrections")).toBeNull();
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
    const panel = document.getElementById("corrections")!;
    expect(panel.querySelector("summary")).toHaveTextContent("What we tested, and where the agent was wrong");
    expect(panel.querySelector("summary")).toHaveTextContent("1 correction");
    // The watch-outs link to it and open it, so the proof is one click from the first screen.
    fireEvent.click(screen.getByRole("link", { name: /What we tested, and where the agent was wrong \(1\)/ }));
    expect(panel).toHaveAttribute("open");
  });
});
