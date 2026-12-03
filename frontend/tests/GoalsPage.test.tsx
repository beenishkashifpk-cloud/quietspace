import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { Goal } from "../src/types/goal";

function renderApp(initialPath = "/goals") {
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
  preferred_focus_minutes: 25,
  preferred_break_minutes: 5,
  created_at: "2026-12-02T00:00:00Z",
};

const focusGoal: Goal = {
  id: "goal-1111-1111-1111-111111111111",
  title: "Weekly Deep Work",
  description: "Auto-computed focus sessions",
  period_type: "weekly",
  metric_type: "focus_minutes",
  target_value: 300,
  current_value: 150,
  progress_percentage: 50,
  is_expired: false,
  start_date: "2026-11-30",
  end_date: "2026-12-06",
  status: "active",
  created_at: "2026-11-30T00:00:00Z",
  updated_at: "2026-12-03T10:00:00Z",
};

const manualExpiredGoal: Goal = {
  id: "goal-2222-2222-2222-222222222222",
  title: "Read Architecture Chapters",
  description: null,
  period_type: "daily",
  metric_type: "manual",
  target_value: 5,
  current_value: 3,
  progress_percentage: 60,
  is_expired: true,
  start_date: "2026-12-01",
  end_date: "2026-12-01",
  status: "active",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T12:00:00Z",
};

describe("QuietSpace Slice 5 GoalsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders activity-backed and manual goals, validates form, and creates a goal with CSRF", async () => {
    const createPayloads: Array<{ body: Record<string, unknown>; csrf: string | null }> = [];
    const goals: Goal[] = [focusGoal, manualExpiredGoal];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-goal-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/goals") && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        createPayloads.push({
          body,
          csrf: new Headers(init.headers).get("X-CSRF-Token"),
        });
        const created: Goal = {
          id: "goal-3333-3333-3333-333333333333",
          title: body.title,
          description: body.description ?? null,
          period_type: body.period_type,
          metric_type: body.metric_type,
          target_value: body.target_value,
          current_value: body.current_value ?? 0,
          progress_percentage: 0,
          is_expired: false,
          start_date: body.start_date ?? "2026-12-01",
          end_date: body.end_date ?? "2026-12-31",
          status: "active",
          created_at: "2026-12-03T12:00:00Z",
          updated_at: "2026-12-03T12:00:00Z",
        };
        goals.unshift(created);
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/goals")) {
        return new Response(
          JSON.stringify({
            items: goals,
            total: goals.length,
            page: 1,
            page_size: 12,
            total_pages: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/goals");

    await waitFor(
      () => {
        expect(screen.getByText("Weekly Deep Work")).toBeInTheDocument();
        expect(screen.getByText("Read Architecture Chapters")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.getByText("150 / 300 min")).toBeInTheDocument();
    expect(screen.getByText("Auto-tracked")).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Manual progress for Read Architecture Chapters"),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Manual progress for Weekly Deep Work"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "New Goal" }));
    const modal = screen.getByRole("dialog", { name: "Create goal" });

    // Submit empty title triggers Zod validation error
    fireEvent.click(within(modal).getByRole("button", { name: "Create goal" }));
    expect(
      await within(modal).findByText("Goal title is required."),
    ).toBeInTheDocument();

    fireEvent.change(within(modal).getByLabelText("Title"), {
      target: { value: "December Tasks Sprint" },
    });
    fireEvent.change(within(modal).getByLabelText("Period"), {
      target: { value: "monthly" },
    });
    fireEvent.change(within(modal).getByLabelText("Metric"), {
      target: { value: "tasks_completed" },
    });
    fireEvent.change(within(modal).getByLabelText("Target value"), {
      target: { value: "25" },
    });
    fireEvent.click(within(modal).getByRole("button", { name: "Create goal" }));

    await waitFor(() => {
      expect(screen.getByText("Goal created.")).toBeInTheDocument();
      expect(screen.getByText("December Tasks Sprint")).toBeInTheDocument();
    });

    expect(createPayloads).toHaveLength(1);
    expect(createPayloads[0]?.csrf).toBe("csrf-goal-1");
    expect(createPayloads[0]?.body).toEqual({
      title: "December Tasks Sprint",
      description: null,
      period_type: "monthly",
      metric_type: "tasks_completed",
      target_value: 25,
    });
  });

  it("updates manual progress, archives goal, filters, deletes with 204, and handles error recovery", async () => {
    let listAttempts = 0;
    let manualState: Goal = { ...manualExpiredGoal, status: "active" };
    let deleted = false;
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-goal-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes(`/api/v1/goals/${manualState.id}`) && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body));
        manualState = {
          ...manualState,
          ...body,
          progress_percentage:
            body.current_value !== undefined
              ? Math.min(100, Math.round((body.current_value / manualState.target_value) * 100))
              : manualState.progress_percentage,
        };
        return new Response(JSON.stringify(manualState), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes(`/api/v1/goals/${manualState.id}`) && init?.method === "DELETE") {
        deleted = true;
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/goals")) {
        listAttempts += 1;
        if (listAttempts === 1) {
          return new Response(JSON.stringify({ detail: "Goals service error" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        const items = deleted ? [] : [manualState];
        return new Response(
          JSON.stringify({
            items,
            total: items.length,
            page: 1,
            page_size: 12,
            total_pages: items.length > 0 ? 1 : 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/goals");

    await waitFor(
      () => {
        expect(screen.getByText("Goals service error")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(screen.getByText("Read Architecture Chapters")).toBeInTheDocument();
    });

    const card = screen.getByRole("article", {
      name: "Goal Read Architecture Chapters",
    });
    fireEvent.click(within(card).getByRole("button", { name: "+1" }));
    await waitFor(() => {
      expect(screen.getByText("Manual goal progress updated.")).toBeInTheDocument();
      expect(within(card).getByText("4 / 5 units")).toBeInTheDocument();
    });

    fireEvent.click(within(card).getByRole("button", { name: "Archive" }));
    await waitFor(() => {
      expect(
        screen.getByText("Goal archived and progress frozen."),
      ).toBeInTheDocument();
      expect(within(card).getByText("Frozen on archive")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Filter by goal status"), {
      target: { value: "archived" },
    });
    fireEvent.change(screen.getByLabelText("Filter by goal period"), {
      target: { value: "daily" },
    });
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) =>
            url.includes("/api/v1/goals") &&
            url.includes("status=archived") &&
            url.includes("period_type=daily"),
        ),
      ).toBe(true);
    });

    fireEvent.click(within(card).getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete goal?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete goal" }));

    await waitFor(() => {
      expect(screen.getByText("Goal deleted.")).toBeInTheDocument();
    });
  });

  it("redirects to /login on 401 session expiry from /goals", async () => {
    let authCalls = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        authCalls += 1;
        if (authCalls === 1) {
          return new Response(
            JSON.stringify({ user: sampleUser, csrf_token: "csrf-goal-3" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ detail: "Not authenticated" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/goals")) {
        return new Response(JSON.stringify({ detail: "Session expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/goals");

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(authCalls).toBeGreaterThanOrEqual(2);
  });
});
