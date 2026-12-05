import { describe, expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Room } from "@/components/room/Room";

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
});
