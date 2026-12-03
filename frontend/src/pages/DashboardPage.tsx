import { Link } from "react-router-dom";
import { FocusTrendChart, type FocusTrendDatum } from "../components/analytics/FocusTrendChart";
import { AppLayout } from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import {
  useAnalyticsOverviewQuery,
  useDailyAnalyticsQuery,
} from "../hooks/useAnalytics";
import { useActiveFocusQuery } from "../hooks/useFocus";
import { useGoalsQuery } from "../hooks/useGoals";
import { ApiError } from "../services/apiClient";
import { DISTRACTION_CATEGORY_LABELS } from "../types/distraction";
import { formatCountdown, formatHoursMinutes } from "../utils/focusTime";

export function DashboardPage() {
  const { user } = useAuth();
  const overviewQuery = useAnalyticsOverviewQuery();
  const dailyQuery = useDailyAnalyticsQuery(7);
  const activeFocusQuery = useActiveFocusQuery();
  const activeGoalsQuery = useGoalsQuery({
    status: "active",
    page: 1,
    page_size: 4,
  });

  const overview = overviewQuery.data;
  const activeSession = activeFocusQuery.data;
  const activeGoals = activeGoalsQuery.data?.items ?? [];

  const trendData: FocusTrendDatum[] = (dailyQuery.data?.items ?? []).map(
    (point) => ({
      label: point.date.slice(5),
      focusMinutes: Math.round(point.focus_seconds / 60),
      completedTasks: point.completed_tasks,
    }),
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <section className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex rounded-full bg-canvas px-3 py-1 text-xs font-medium text-accent">
                Workspace Overview · {user?.timezone ?? "UTC"}
              </span>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink-primary">
                Signed in as {user?.name}
              </h1>
              <p className="mt-1 text-sm text-ink-secondary">
                Focus cadence: {user?.preferred_focus_minutes ?? 25}m work /{" "}
                {user?.preferred_break_minutes ?? 5}m break.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/focus"
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover"
              >
                {activeSession ? "Resume Timer" : "Start Focus"}
              </Link>
              <Link
                to="/tasks"
                className="rounded-lg border border-black/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink-primary hover:bg-canvas"
              >
                Tasks
              </Link>
              <Link
                to="/analytics"
                className="rounded-lg border border-black/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink-primary hover:bg-canvas"
              >
                Full Analytics
              </Link>
              <Link
                to="/account"
                className="rounded-lg border border-black/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink-secondary hover:bg-canvas hover:text-ink-primary"
              >
                Account
              </Link>
            </div>
          </div>

          {activeSession ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3">
              <div>
                <p className="text-xs font-medium text-accent">
                  {activeSession.status === "paused"
                    ? "Paused Focus Session"
                    : "Active Focus Session"}
                </p>
                <p className="text-sm font-medium text-ink-primary">
                  {activeSession.task_title ?? "Unlinked session"} · Remaining{" "}
                  <span className="font-mono">
                    {formatCountdown(activeSession.remaining_seconds)}
                  </span>
                </p>
              </div>
              <Link
                to="/focus"
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
              >
                Open Timer
              </Link>
            </div>
          ) : null}
        </section>

        {overviewQuery.isLoading ? (
          <div aria-label="Loading workspace metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl border border-black/10 bg-surface"
              />
            ))}
          </div>
        ) : overviewQuery.isError ? (
          <section className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
            <p className="text-sm text-ink-secondary">
              {overviewQuery.error instanceof ApiError
                ? `Analytics summary unavailable (${overviewQuery.error.message}).`
                : "Unable to load live metrics summary."}
            </p>
          </section>
        ) : overview ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
              <p className="text-xs font-medium text-ink-secondary">Today&apos;s Focus</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
                {formatHoursMinutes(overview.daily_focus_seconds)}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                This week: {formatHoursMinutes(overview.weekly_focus_seconds)}
              </p>
            </article>

            <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
              <p className="text-xs font-medium text-ink-secondary">Focus Streak</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
                {overview.current_streak_days}{" "}
                {overview.current_streak_days === 1 ? "day" : "days"}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {overview.focus_consistency_days}/{overview.consistency_window_days}{" "}
                active days (30d)
              </p>
            </article>

            <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
              <p className="text-xs font-medium text-ink-secondary">Task Completion</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
                {overview.task_completion_rate}%
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {overview.planned_vs_completed_tasks.completed_tasks} of{" "}
                {overview.planned_vs_completed_tasks.eligible_tasks} active tasks
              </p>
            </article>

            <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
              <p className="text-xs font-medium text-ink-secondary">
                Top Blocker / Peak Hour
              </p>
              <p className="mt-2 text-lg font-semibold tracking-tight text-ink-primary">
                {overview.most_productive_hour_window
                  ? overview.most_productive_hour_window.label
                  : "No focus data yet"}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                Distraction:{" "}
                {overview.most_common_distraction
                  ? `${DISTRACTION_CATEGORY_LABELS[overview.most_common_distraction.category]} (${overview.most_common_distraction.share_percentage}%)`
                  : "None logged"}
              </p>
            </article>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <FocusTrendChart
              title="7-Day Focus & Task Pulse"
              subtitle={`Recorded in ${dailyQuery.data?.timezone ?? user?.timezone ?? "UTC"}`}
              data={trendData}
              isLoading={dailyQuery.isLoading}
              isError={dailyQuery.isError}
              errorMessage={
                dailyQuery.error instanceof ApiError
                  ? dailyQuery.error.message
                  : undefined
              }
              onRetry={() => {
                void dailyQuery.refetch();
              }}
            />
          </div>

          <section
            aria-label="Active goals summary"
            className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-ink-primary">
                Active Goals
              </h2>
              <Link
                to="/goals"
                className="text-xs font-medium text-accent hover:underline"
              >
                Manage
              </Link>
            </div>

            {activeGoalsQuery.isLoading ? (
              <div className="mt-4 space-y-2">
                <div className="h-12 animate-pulse rounded-lg bg-canvas" />
                <div className="h-12 animate-pulse rounded-lg bg-canvas" />
              </div>
            ) : activeGoals.length === 0 ? (
              <p className="mt-6 text-xs text-ink-secondary">
                No active goals yet. Create a target on the Goals page to track progress
                here.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {activeGoals.map((goal) => (
                  <li
                    key={goal.id}
                    className="rounded-lg border border-black/10 bg-canvas p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-ink-primary">
                        {goal.title}
                      </span>
                      <span className="font-semibold text-accent">
                        {goal.progress_percentage}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{
                          width: `${Math.min(100, goal.progress_percentage)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
