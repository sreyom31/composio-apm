import { describe, expect, test, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { Room } from "@/components/room/Room";
import { COMPOSIO_AUTH_CONFIGS_URL } from "@/lib/report/route";
import { ReportVersionSchema } from "@/lib/report/schema";
import type { RunEvent } from "@/lib/store/types";
import googleJson from "../../fixtures/google.json";

const google = ReportVersionSchema.parse(googleJson);

class FakeEventSource {
  static last: FakeEventSource;
  onmessage: ((m: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  readyState = 0;
  constructor() {
    FakeEventSource.last = this;
  }
  close() {
    this.readyState = 2;
  }
}

describe("Room", () => {
  test("a run that can't be reached shows a way out instead of spinning", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "Run not found." }), { status: 404 }));
    render(<Room runId="run_missing" />);
    await act(async () => {
      FakeEventSource.last.readyState = 2;
      FakeEventSource.last.onerror?.();
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(screen.getByText(/couldn't find this investigation/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start a new one/i })).toHaveAttribute("href", "/");
    vi.unstubAllGlobals();
  });

  const at = "2026-12-06T10:00:00.000Z";
  const emit = async (events: Omit<RunEvent, "at">[]) => {
    await act(async () => {
      for (const e of events) FakeEventSource.last.onmessage?.({ data: JSON.stringify({ at, ...e }) });
    });
  };
  const found = (managed: "yes" | "no"): Omit<RunEvent, "at">[] => [
    { seq: 1, type: "stage", message: "Identifying the app", data: { stage: "resolve", status: "start" } },
    { seq: 2, type: "finding", message: "Investigating Miro (miro.com)", data: { app: { name: "Miro", slug: "miro", domain: "miro.com" } } },
    { seq: 3, type: "finding", message: "Composio check", data: { composio: { managed, authSchemes: managed === "yes" ? ["OAUTH2"] : [] } } },
  ];

  test("the first answer appears as soon as the Composio check returns, in the guide's own answer card and road", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    expect(screen.queryByTestId("early-answer")).not.toBeInTheDocument();
    await emit(found("yes"));
    const card = within(screen.getByTestId("early-answer")).getByTestId("route-card");
    expect(card).toHaveTextContent("Your users can likely connect today");
    expect(within(card).getByTestId("first-action")).toHaveAttribute("href", COMPOSIO_AUTH_CONFIGS_URL);
    // The road shows what's known (today, on Composio's app) and leaves gaps for what the research will fill in.
    const road = screen.getByTestId("road");
    expect(road).toHaveTextContent("Today");
    expect(road).toHaveTextContent("10 min");
    expect(within(road).getAllByTestId("pending-stop")).toHaveLength(3);
    expect(road).toHaveTextContent("Waiting on Miro");
    vi.unstubAllGlobals();
  });

  test("without a managed app the first answer says so, offers no Composio shortcut, and the whole road is still to come", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    await emit(found("no"));
    const card = within(screen.getByTestId("early-answer")).getByTestId("route-card");
    expect(card).toHaveTextContent("You'll need your own Miro OAuth app");
    expect(card).not.toHaveTextContent(/managed/i);
    expect(within(card).queryByTestId("first-action")).not.toBeInTheDocument();
    expect(screen.getByTestId("road")).not.toHaveTextContent("Today");
    expect(within(screen.getByTestId("road")).getAllByTestId("pending-stop")).toHaveLength(3);
    vi.unstubAllGlobals();
  });

  test("nothing on screen is said twice: stages show once, a note shows once (in the log), the app name once as a heading", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    await emit([
      ...found("yes"),
      { seq: 4, type: "stage", message: "Identifying the app: done", data: { stage: "resolve", status: "end" } },
      { seq: 5, type: "source", message: "Read Miro Marketplace", data: { id: "S1", url: "https://developers.miro.com/docs/miro-marketplace", kind: "official" } },
      { seq: 6, type: "finding", message: "External OAuth onboarding can launch via an installation link without Marketplace approval. Listing is optional.", data: { sourceIds: ["S1"] } },
    ]);
    expect(screen.queryByText(/Identifying the app/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/External OAuth onboarding can launch/)).toHaveLength(1);
    expect(screen.queryByTestId("early-notes")).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Miro" })).toHaveLength(1);
    expect(screen.getAllByText(/miro\.com\/docs\/miro-marketplace|Read Miro Marketplace/)).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  test("when the first draft arrives, it fills in the same answer card and road rather than replacing the page", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    await emit(found("yes"));
    expect(screen.getByTestId("route-card")).toBeInTheDocument();
    await emit([{ seq: 4, type: "draft", message: "First draft", data: { ...google, app: { ...google.app, name: "Miro" } } }]);
    expect(screen.getAllByTestId("route-card")).toHaveLength(1);
    expect(screen.getAllByTestId("road")).toHaveLength(1);
    expect(screen.queryAllByTestId("pending-stop")).toHaveLength(0);
    vi.unstubAllGlobals();
  });
});
