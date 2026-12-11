import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { AnalyticsOverview } from "../src/types/analytics";

function renderApp(initialPath = "/analytics") {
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
  timezone: "America/New_York",
  preferred_focus_minutes: 25,
  preferred_break_minutes: 5,
  created_at: "2026-12-02T00:00:00Z",
};

const populatedOverview: AnalyticsOverview = {
  timezone: "America/New_York",
  total_focus_seconds: 9000,
  total_focus_sessions: 6,
  average_session_seconds: 1500,
  daily_focus_seconds: 3000,
  weekly_focus_seconds: 5400,
  monthly_focus_seconds: 9000,
  task_completion_rate: 75,
  goal_completion_rate: 50,
  active_goals_count: 1,
  completed_goals_count: 1,
  most_productive_hour_window: {
    hour_start: 9,
    label: "09:00–10:00",
    focus_seconds: 4500,
    session_count: 3,
  },
  most_common_distraction: {
    category: "phone",
    count: 4,
    share_percentage: 57.1,
  },
  focus_consistency_days: 5,
  consistency_window_days: 30,
  current_streak_days: 3,
  week_over_week_comparison: {
    current_week_seconds: 5400,
    previous_week_seconds: 3600,
    delta_seconds: 1800,
    percentage_change: 50,
    is_current_week_partial: true,
    status: "ahead",
  },
  planned_vs_completed_tasks: {
    total_tasks: 5,
    eligible_tasks: 4,
    completed_tasks: 3,
    pending_tasks: 1,
    in_progress_tasks: 0,
    cancelled_tasks: 1,
  },
};

describe("QuietSpace Slice 6 DashboardPage & AnalyticsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders DashboardPage (/app) KPI summary, active session banner, and Recharts pulse", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-dash-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/overview")) {
        return new Response(JSON.stringify(populatedOverview), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/analytics/daily")) {
        return new Response(
          JSON.stringify({
            timezone: "America/New_York",
            days: 7,
            items: [
              {
                date: "2026-12-03",
                focus_seconds: 3000,
                session_count: 2,
                completed_tasks: 2,
                distraction_count: 1,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(
          JSON.stringify({
            id: "sess-1",
            task_id: null,
            task_title: "Finish CIT331 report",
            session_type: "focus",
            planned_duration: 1500,
            actual_duration: 0,
            status: "active",
            started_at: "2026-12-03T10:00:00Z",
            paused_at: null,
            total_paused_seconds: 0,
            ended_at: null,
            created_at: "2026-12-03T10:00:00Z",
            updated_at: "2026-12-03T10:00:00Z",
            elapsed_seconds: 300,
            remaining_seconds: 1200,
            is_expired: false,
            server_now: "2026-12-03T10:05:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/goals")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: "goal-1",
                title: "Deep work sprint",
                description: null,
                period_type: "weekly",
                metric_type: "focus_minutes",
                target_value: 180,
                current_value: 90,
                progress_percentage: 50,
                is_expired: false,
                start_date: "2026-11-30",
                end_date: "2026-12-06",
                status: "active",
                created_at: "2026-11-30T00:00:00Z",
                updated_at: "2026-12-03T10:00:00Z",
              },
            ],
            total: 1,
            page: 1,
            page_size: 4,
            total_pages: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/app");

    await waitFor(
      () => {
        expect(screen.getByText("Signed in as Alex Rivera")).toBeInTheDocument();
        expect(screen.getByText("50m")).toBeInTheDocument();
        expect(screen.getByText("3 days")).toBeInTheDocument();
        expect(screen.getByText("75%")).toBeInTheDocument();
        expect(screen.getByText("09:00–10:00")).toBeInTheDocument();
        expect(screen.getByText("Deep work sprint")).toBeInTheDocument();
        expect(screen.getByTestId("focus-trend-chart")).toBeInTheDocument();
      },
      { timeout: 15000 },
    );
  });

  it("renders AnalyticsPage (/analytics), switches granularity tabs & distraction window", async () => {
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-ana-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/overview")) {
        return new Response(JSON.stringify(populatedOverview), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/analytics/daily")) {
        return new Response(
          JSON.stringify({
            timezone: "America/New_York",
            days: 14,
            items: [
              {
                date: "2026-12-03",
                focus_seconds: 3000,
                session_count: 2,
                completed_tasks: 1,
                distraction_count: 1,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/weekly")) {
        return new Response(
          JSON.stringify({
            timezone: "America/New_York",
            weeks: 8,
            items: [
              {
                week_start: "2026-11-30",
                week_end: "2026-12-06",
                focus_seconds: 5400,
                session_count: 4,
                completed_tasks: 3,
                distraction_count: 2,
                is_partial: true,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/monthly")) {
        return new Response(
          JSON.stringify({
            timezone: "America/New_York",
            months: 6,
            items: [
              {
                month_key: "2026-12",
                label: "Dec 2026",
                focus_seconds: 9000,
                session_count: 6,
                completed_tasks: 3,
                distraction_count: 4,
                is_partial: true,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/distractions")) {
        return new Response(
          JSON.stringify({
            timezone: "America/New_York",
            days: url.includes("days=14") ? 14 : 30,
            total_distractions: 7,
            focus_sessions_in_window: 6,
            distractions_per_session: 1.17,
            categories: [
              { category: "phone", count: 4, percentage: 57.1 },
              { category: "noise", count: 3, percentage: 42.9 },
            ],
            daily_trend: [{ date: "2026-12-03", count: 2 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/analytics");

    await waitFor(
      () => {
        expect(screen.getByText("2h 30m")).toBeInTheDocument();
        expect(screen.getByText(/Most frequent distraction:/i)).toBeInTheDocument();
        expect(
          screen.getByTestId("distraction-breakdown-chart"),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Weekly (8w)" }));
    await waitFor(() => {
      expect(
        requestedUrls.some((url) => url.includes("/api/v1/analytics/weekly?weeks=8")),
      ).toBe(true);
    });

    fireEvent.click(screen.getByRole("button", { name: "Monthly (6m)" }));
    await waitFor(() => {
      expect(
        requestedUrls.some((url) => url.includes("/api/v1/analytics/monthly?months=6")),
      ).toBe(true);
    });

    fireEvent.change(screen.getByLabelText("Distraction analytics window"), {
      target: { value: "14" },
    });
    await waitFor(() => {
      expect(
        requestedUrls.some((url) =>
          url.includes("/api/v1/analytics/distractions?days=14"),
        ),
      ).toBe(true);
    });
  });

  it("displays honest empty states when user has zero recorded sessions or distractions", async () => {
    const emptyOverview: AnalyticsOverview = {
      timezone: "UTC",
      total_focus_seconds: 0,
      total_focus_sessions: 0,
      average_session_seconds: 0,
      daily_focus_seconds: 0,
      weekly_focus_seconds: 0,
      monthly_focus_seconds: 0,
      task_completion_rate: 0,
      goal_completion_rate: 0,
      active_goals_count: 0,
      completed_goals_count: 0,
      most_productive_hour_window: null,
      most_common_distraction: null,
      focus_consistency_days: 0,
      consistency_window_days: 30,
      current_streak_days: 0,
      week_over_week_comparison: {
        current_week_seconds: 0,
        previous_week_seconds: 0,
        delta_seconds: 0,
        percentage_change: null,
        is_current_week_partial: true,
        status: "insufficient_baseline",
      },
      planned_vs_completed_tasks: {
        total_tasks: 0,
        eligible_tasks: 0,
        completed_tasks: 0,
        pending_tasks: 0,
        in_progress_tasks: 0,
        cancelled_tasks: 0,
      },
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-ana-empty" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/overview")) {
        return new Response(JSON.stringify(emptyOverview), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/analytics/daily")) {
        return new Response(
          JSON.stringify({
            timezone: "UTC",
            days: 14,
            items: [
              {
                date: "2026-12-03",
                focus_seconds: 0,
                session_count: 0,
                completed_tasks: 0,
                distraction_count: 0,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/analytics/distractions")) {
        return new Response(
          JSON.stringify({
            timezone: "UTC",
            days: 30,
            total_distractions: 0,
            focus_sessions_in_window: 0,
            distractions_per_session: null,
            categories: [],
            daily_trend: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/analytics");

    await waitFor(
      () => {
        expect(
          screen.getByText(/Insufficient previous-week baseline/i),
        ).toBeInTheDocument();
        expect(
          screen.getByText(
            /No focus sessions or completed tasks recorded in this window yet\./i,
          ),
        ).toBeInTheDocument();
        expect(
          screen.getByText(/No distractions logged during this window\./i),
        ).toBeInTheDocument();
      },
      { timeout: 15000 },
    );
  });
});
