import { describe, expect, test, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import { Room } from "@/components/room/Room";
import { COMPOSIO_AUTH_CONFIGS_URL } from "@/lib/report/route";
import type { RunEvent } from "@/lib/store/types";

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

  test("the first answer and a first action appear as soon as the Composio check returns, before any draft", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    expect(screen.queryByTestId("early-answer")).not.toBeInTheDocument();
    await emit(found("yes"));
    const card = screen.getByTestId("early-answer");
    expect(card).toHaveTextContent("You can probably start today with no OAuth setup: Composio already runs an OAuth app for Miro.");
    expect(within(card).getByTestId("first-action")).toHaveAttribute("href", COMPOSIO_AUTH_CONFIGS_URL);
    expect(card).toHaveTextContent("Still to come: whether Composio's app covers what your agent needs");
    vi.unstubAllGlobals();
  });

  test("without a managed app the first answer says so and offers no shortcut", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    await emit(found("no"));
    const card = screen.getByTestId("early-answer");
    expect(card).toHaveTextContent("You'll need your own Miro OAuth app.");
    // When Composio has no managed app, the answer is about the developer's own app and says nothing of Composio's.
    expect(card).not.toHaveTextContent(/managed/i);
    expect(within(card).queryByTestId("first-action")).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  test("the agent's notes show in the main pane as they arrive, marked as unchecked; page reads stay in the log", async () => {
    vi.stubGlobal("EventSource", FakeEventSource);
    render(<Room runId="run_live" />);
    await emit([
      ...found("yes"),
      { seq: 4, type: "source", message: "Read Miro Marketplace", data: { id: "S1", url: "https://developers.miro.com/docs/miro-marketplace", kind: "official" } },
      { seq: 5, type: "finding", message: "External OAuth onboarding can launch via an installation link without Marketplace approval.", data: { sourceIds: ["S1"] } },
    ]);
    const notes = screen.getByTestId("early-notes");
    expect(notes).toHaveTextContent("not fact-checked yet");
    expect(within(notes).getAllByRole("listitem")).toHaveLength(1);
    expect(notes).toHaveTextContent("External OAuth onboarding can launch via an installation link");
    expect(notes).not.toHaveTextContent("Read Miro Marketplace");
    vi.unstubAllGlobals();
  });
});
