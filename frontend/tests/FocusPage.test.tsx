import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { FocusSession } from "../src/types/focus";
import type { Task } from "../src/types/task";

function renderApp(initialPath = "/focus") {
  window.history.pushState({}, "", initialPath);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
}

const sampleUser = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Alex Rivera",
  email: "alex@example.com",
  timezone: "UTC",
  preferred_focus_minutes: 30,
  preferred_break_minutes: 7,
  created_at: "2026-12-02T00:00:00Z",
};

const sampleTask: Task = {
  id: "aaaa1111-1111-1111-1111-111111111111",
  title: "Write thesis abstract",
  description: null,
  priority: "high",
  status: "in_progress",
  due_date: null,
  completed_at: null,
  created_at: "2026-12-01T08:00:00Z",
  updated_at: "2026-12-02T08:00:00Z",
};

function makeSession(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: "ffff1111-1111-1111-1111-111111111111",
    task_id: sampleTask.id,
    task_title: sampleTask.title,
    session_type: "focus",
    planned_duration: 1800,
    actual_duration: 0,
    status: "active",
    started_at: "2026-12-03T10:00:00Z",
    paused_at: null,
    total_paused_seconds: 0,
    ended_at: null,
    created_at: "2026-12-03T10:00:00Z",
    updated_at: "2026-12-03T10:00:00Z",
    elapsed_seconds: 0,
    remaining_seconds: 1800,
    is_expired: false,
    server_now: "2026-12-03T10:00:00Z",
    ...overrides,
  };
}

describe("QuietSpace Slice 3 FocusPage Timer & Recovery", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders user presets, validates custom duration, and starts custom session with CSRF token and task_id", async () => {
    const startBodies: Array<{ body: Record<string, unknown>; csrf: string | null }> = [];
    let unexpectedCompleteCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-focus-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(null), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({
            items: [sampleTask],
            total: 1,
            page: 1,
            page_size: 50,
            total_pages: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/start") && init?.method === "POST") {
        const headers = new Headers(init.headers);
        startBodies.push({
          body: JSON.parse(String(init.body)),
          csrf: headers.get("X-CSRF-Token"),
        });
        return new Response(
          JSON.stringify(
            makeSession({
              planned_duration: 2700,
              remaining_seconds: 2700,
            }),
          ),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/complete")) {
        unexpectedCompleteCalls += 1;
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByRole("button", { name: "Pomodoro (30m)" })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.getByRole("button", { name: "Short Break (7m)" })).toBeInTheDocument();
    expect(screen.getByTestId("timer-preview")).toHaveTextContent("30:00");

    // Select custom preset and test Zod validation bounds
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    const customInput = screen.getByLabelText(/Custom Focus Duration/i);
    fireEvent.change(customInput, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Start Custom Focus" }));

    expect(
      await screen.findByText("Duration must be at least 1 minute."),
    ).toBeInTheDocument();
    expect(startBodies).toHaveLength(0);

    fireEvent.change(customInput, { target: { value: "241" } });
    fireEvent.click(screen.getByRole("button", { name: "Start Custom Focus" }));
    expect(
      await screen.findByText("Duration cannot exceed 240 minutes."),
    ).toBeInTheDocument();

    // Link a task and start valid 45m focus session
    fireEvent.change(screen.getByLabelText(/Link to Task/i), {
      target: { value: sampleTask.id },
    });
    fireEvent.change(customInput, { target: { value: "45" } });
    fireEvent.click(screen.getByRole("button", { name: "Start Custom Focus" }));

    await waitFor(() => {
      expect(screen.getByTestId("timer-countdown")).toHaveTextContent("45:00");
    });

    expect(startBodies).toHaveLength(1);
    expect(startBodies[0]?.csrf).toBe("csrf-focus-1");
    expect(startBodies[0]?.body).toEqual({
      session_type: "focus",
      planned_duration: 2700,
      task_id: sampleTask.id,
    });
    expect(unexpectedCompleteCalls).toBe(0);
  });

  it("handles Pause, Resume, and confirmed Stop lifecycle transitions", async () => {
    const active = makeSession({ remaining_seconds: 1200, planned_duration: 1500 });
    const paused = makeSession({
      status: "paused",
      remaining_seconds: 1180,
      planned_duration: 1500,
      paused_at: "2026-12-03T10:05:20Z",
      updated_at: "2026-12-03T10:05:20Z",
    });
    const resumed = makeSession({
      status: "active",
      remaining_seconds: 1180,
      planned_duration: 1500,
      updated_at: "2026-12-03T10:06:00Z",
    });
    const stopped = makeSession({
      status: "stopped",
      planned_duration: 1500,
      actual_duration: 320,
      remaining_seconds: 0,
      ended_at: "2026-12-03T10:06:20Z",
    });

    const calledEndpoints: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-focus-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(active), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes(`/api/v1/focus/${active.id}/pause`) && init?.method === "POST") {
        calledEndpoints.push("pause");
        return new Response(JSON.stringify(paused), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes(`/api/v1/focus/${active.id}/resume`) && init?.method === "POST") {
        calledEndpoints.push("resume");
        return new Response(JSON.stringify(resumed), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes(`/api/v1/focus/${active.id}/stop`) && init?.method === "POST") {
        calledEndpoints.push("stop");
        return new Response(JSON.stringify(stopped), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByTestId("timer-countdown")).toHaveTextContent("20:00");
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    const timerRegion = screen.getByRole("region", { name: "Active focus timer" });
    await waitFor(() => {
      expect(within(timerRegion).getByText("Paused")).toBeInTheDocument();
      expect(screen.getByTestId("timer-countdown")).toHaveTextContent("19:40");
    });

    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    await waitFor(() => {
      expect(within(timerRegion).getByText("Active")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(
      screen.getByRole("alertdialog", { name: "Confirm stop focus session" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm Stop" }));
    await waitFor(() => {
      expect(
        screen.getByText(/Focus Session stopped — 5m 20s recorded\./i),
      ).toBeInTheDocument();
    });

    expect(calledEndpoints).toEqual(["pause", "resume", "stop"]);
  });

  it("recovers paused session on reload without auto-completing", async () => {
    const paused = makeSession({
      status: "paused",
      remaining_seconds: 320,
      planned_duration: 1500,
      paused_at: "2026-12-03T10:15:00Z",
    });

    const completeMock = vi.fn();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-focus-3" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(paused), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/complete")) {
        completeMock();
        return new Response(JSON.stringify(paused), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByTestId("timer-countdown")).toHaveTextContent("05:20");
      },
      { timeout: 5000 },
    );
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    expect(completeMock).not.toHaveBeenCalled();
  });

  it("recovers expired session on reload and auto-completes exactly once", async () => {
    const expiredSession = makeSession({
      id: "eeee1111-1111-1111-1111-111111111111",
      status: "active",
      remaining_seconds: 0,
      is_expired: true,
      planned_duration: 1500,
    });
    const completedSession = makeSession({
      id: expiredSession.id,
      status: "completed",
      remaining_seconds: 0,
      actual_duration: 1500,
      planned_duration: 1500,
      ended_at: "2026-12-03T10:25:00Z",
    });

    let completeCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-focus-4" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(
          JSON.stringify(completeCalls > 0 ? null : expiredSession),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url.includes(`/api/v1/focus/${expiredSession.id}/complete`) &&
        init?.method === "POST"
      ) {
        completeCalls += 1;
        return new Response(JSON.stringify(completedSession), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(
          screen.getByText(/Focus Session completed — 25m recorded\./i),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(completeCalls).toBe(1);
  });

  it("auto-completes once when live countdown reaches 00:00 and handles visibilitychange resync", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let activeCalls = 0;
    let completeCalls = 0;

    const finishing = makeSession({
      id: "aaaa2222-2222-2222-2222-222222222222",
      status: "active",
      planned_duration: 60,
      remaining_seconds: 1,
      is_expired: false,
    });
    const completed = makeSession({
      id: finishing.id,
      status: "completed",
      planned_duration: 60,
      actual_duration: 60,
      remaining_seconds: 0,
      ended_at: "2026-12-03T10:01:00Z",
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-focus-5" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        activeCalls += 1;
        return new Response(JSON.stringify(completeCalls > 0 ? null : finishing), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url.includes(`/api/v1/focus/${finishing.id}/complete`) &&
        init?.method === "POST"
      ) {
        completeCalls += 1;
        return new Response(JSON.stringify(completed), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByTestId("timer-countdown")).toHaveTextContent("00:01");
      },
      { timeout: 5000 },
    );

    const callsBeforeVisibility = activeCalls;
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));

    await waitFor(() => {
      expect(activeCalls).toBeGreaterThan(callsBeforeVisibility);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });

    await waitFor(() => {
      expect(
        screen.getByText(/Focus Session completed — 1m recorded\./i),
      ).toBeInTheDocument();
    });
    expect(completeCalls).toBe(1);
  });

  it("re-verifies AuthContext on 401 from /focus/active and redirects to /login", async () => {
    let authCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        authCalls += 1;
        if (authCalls === 1) {
          return new Response(
            JSON.stringify({ user: sampleUser, csrf_token: "csrf-focus-6" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ detail: "Not authenticated" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/focus/active") || url.includes("/api/v1/tasks")) {
        return new Response(JSON.stringify({ detail: "Session expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(authCalls).toBeGreaterThanOrEqual(2);
  });

  it("renders session history, applies filters and pagination, and only allows deleting finalized sessions", async () => {
    const requestedUrls: string[] = [];
    const completedSession = makeSession({
      id: "hist-1111-1111-1111-111111111111",
      task_title: "Write thesis abstract",
      session_type: "focus",
      status: "completed",
      planned_duration: 1500,
      actual_duration: 1500,
      ended_at: "2026-12-03T10:25:00Z",
    });
    const activeHistoryRow = makeSession({
      id: "hist-2222-2222-2222-222222222222",
      task_id: null,
      task_title: null,
      session_type: "short_break",
      status: "active",
      planned_duration: 300,
      actual_duration: 0,
      remaining_seconds: 180,
      ended_at: null,
    });

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-history-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(null), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/sessions")) {
        return new Response(
          JSON.stringify({
            items: [completedSession, activeHistoryRow],
            total: 12,
            page: url.includes("page=2") ? 2 : 1,
            page_size: 10,
            total_pages: 2,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByText("Write thesis abstract")).toBeInTheDocument();
        expect(screen.getByText("Unlinked session")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // Finalized row has a Delete button; active row does not
    expect(
      screen.getByRole("button", { name: "Delete session Write thesis abstract" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete session short_break" }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by session type"), {
      target: { value: "focus" },
    });
    fireEvent.change(screen.getByLabelText("Filter by session status"), {
      target: { value: "completed" },
    });

    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) =>
            url.includes("/api/v1/focus/sessions") &&
            url.includes("session_type=focus") &&
            url.includes("status=completed"),
        ),
      ).toBe(true);
    });

    const nextButton = screen.getByRole("button", { name: "Next" });
    await waitFor(() => {
      expect(nextButton).toBeEnabled();
    });

    fireEvent.click(nextButton);
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) => url.includes("/api/v1/focus/sessions") && url.includes("page=2"),
        ),
      ).toBe(true);
    });
  });

  it("deletes a finalized session with 204 confirmation and handles history error recovery", async () => {
    const deletableSession = makeSession({
      id: "hist-3333-3333-3333-333333333333",
      task_title: "Complete Sprint Review",
      status: "stopped",
      planned_duration: 1500,
      actual_duration: 600,
      ended_at: "2026-12-03T11:10:00Z",
    });

    let historyAttempts = 0;
    let deleted = false;
    let deleteCsrfHeader: string | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-delete-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(null), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url.includes(`/api/v1/focus/sessions/${deletableSession.id}`) &&
        init?.method === "DELETE"
      ) {
        deleteCsrfHeader = new Headers(init.headers).get("X-CSRF-Token");
        deleted = true;
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/focus/sessions")) {
        historyAttempts += 1;
        if (historyAttempts === 1) {
          return new Response(JSON.stringify({ detail: "Temporary database error" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            items: deleted ? [] : [deletableSession],
            total: deleted ? 0 : 1,
            page: 1,
            page_size: 10,
            total_pages: deleted ? 0 : 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    await waitFor(
      () => {
        expect(screen.getByText("Temporary database error")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry History" }));

    await waitFor(() => {
      expect(screen.getByText("Complete Sprint Review")).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Delete session Complete Sprint Review" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Delete focus session?" });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete session" }));

    await waitFor(() => {
      expect(
        screen.getByText("Focus session removed from history."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("No focus sessions recorded yet."),
      ).toBeInTheDocument();
    });
    expect(deleteCsrfHeader).toBe("csrf-delete-1");
  });
});
