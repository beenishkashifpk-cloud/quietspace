import { useMemo, useState } from "react";
import { DistractionBreakdownChart } from "../components/analytics/DistractionBreakdownChart";
import { FocusTrendChart, type FocusTrendDatum } from "../components/analytics/FocusTrendChart";
import { AppLayout } from "../components/layout/AppLayout";
import {
  useAnalyticsOverviewQuery,
  useDailyAnalyticsQuery,
  useDistractionAnalyticsQuery,
  useMonthlyAnalyticsQuery,
  useWeeklyAnalyticsQuery,
} from "../hooks/useAnalytics";
import { ApiError } from "../services/apiClient";
import { DISTRACTION_CATEGORY_LABELS } from "../types/distraction";
import { formatDurationLabel, formatHoursMinutes } from "../utils/focusTime";

type TrendRange = "daily14" | "daily30" | "weekly8" | "monthly6";

export function AnalyticsPage() {
  const [trendRange, setTrendRange] = useState<TrendRange>("daily14");
  const [distractionDays, setDistractionDays] = useState<number>(30);

  const overviewQuery = useAnalyticsOverviewQuery();
  const daily14Query = useDailyAnalyticsQuery(14, trendRange === "daily14");
  const daily30Query = useDailyAnalyticsQuery(30, trendRange === "daily30");
  const weeklyQuery = useWeeklyAnalyticsQuery(8, trendRange === "weekly8");
  const monthlyQuery = useMonthlyAnalyticsQuery(6, trendRange === "monthly6");
  const distractionsQuery = useDistractionAnalyticsQuery(distractionDays);

  const activeTrendState = useMemo(() => {
    if (trendRange === "daily14") {
      return {
        title: "Daily Focus & Tasks (14 Days)",
        subtitle: "Finalized focus minutes vs completed tasks per local calendar day.",
        data: (daily14Query.data?.items ?? []).map(
          (item): FocusTrendDatum => ({
            label: item.date.slice(5),
            focusMinutes: Math.round(item.focus_seconds / 60),
            completedTasks: item.completed_tasks,
          }),
        ),
        isLoading: daily14Query.isLoading,
        isError: daily14Query.isError,
        error: daily14Query.error,
        retry: () => void daily14Query.refetch(),
      };
    }
    if (trendRange === "daily30") {
      return {
        title: "Daily Focus & Tasks (30 Days)",
        subtitle: "30-day rolling daily breakdown in your local timezone.",
        data: (daily30Query.data?.items ?? []).map(
          (item): FocusTrendDatum => ({
            label: item.date.slice(5),
            focusMinutes: Math.round(item.focus_seconds / 60),
            completedTasks: item.completed_tasks,
          }),
        ),
        isLoading: daily30Query.isLoading,
        isError: daily30Query.isError,
        error: daily30Query.error,
        retry: () => void daily30Query.refetch(),
      };
    }
    if (trendRange === "weekly8") {
      return {
        title: "Weekly Focus & Tasks (8 Weeks)",
        subtitle: "Monday–Sunday totals (current week marked partial until Sunday).",
        data: (weeklyQuery.data?.items ?? []).map(
          (item): FocusTrendDatum => ({
            label: item.is_partial ? `${item.week_start.slice(5)}*` : item.week_start.slice(5),
            focusMinutes: Math.round(item.focus_seconds / 60),
            completedTasks: item.completed_tasks,
          }),
        ),
        isLoading: weeklyQuery.isLoading,
        isError: weeklyQuery.isError,
        error: weeklyQuery.error,
        retry: () => void weeklyQuery.refetch(),
      };
    }
    return {
      title: "Monthly Focus & Tasks (6 Months)",
      subtitle: "Calendar month aggregation across finalized focus blocks and tasks.",
      data: (monthlyQuery.data?.items ?? []).map(
        (item): FocusTrendDatum => ({
          label: item.label,
          focusMinutes: Math.round(item.focus_seconds / 60),
          completedTasks: item.completed_tasks,
        }),
      ),
      isLoading: monthlyQuery.isLoading,
      isError: monthlyQuery.isError,
      error: monthlyQuery.error,
      retry: () => void monthlyQuery.refetch(),
    };
  }, [trendRange, daily14Query, daily30Query, weeklyQuery, monthlyQuery]);

  const overview = overviewQuery.data;

  const wowSummary = useMemo(() => {
    if (!overview) {
      return "";
    }
    const wow = overview.week_over_week_comparison;
    if (wow.status === "insufficient_baseline") {
      return "Insufficient previous-week baseline (0m recorded last week).";
    }
    const prefix = wow.percentage_change !== null && wow.percentage_change > 0 ? "+" : "";
    const partialNote = wow.is_current_week_partial ? " (current week in progress)" : "";
    return `${prefix}${wow.percentage_change}% vs last week (${formatHoursMinutes(wow.previous_week_seconds)})${partialNote}`;
  }, [overview]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              Focus Analytics
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Real-data intelligence calculated dynamically in{" "}
              <span className="font-medium text-ink-primary">
                {overview?.timezone ?? "your timezone"}
              </span>
              .
            </p>
          </div>
        </div>

        {overviewQuery.isLoading ? (
          <div aria-label="Loading analytics overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl border border-black/10 bg-surface"
              />
            ))}
          </div>
        ) : overviewQuery.isError ? (
          <section className="rounded-xl border border-status-error/25 bg-status-error/10 p-6">
            <p className="text-sm font-medium text-status-error">
              {overviewQuery.error instanceof ApiError
                ? overviewQuery.error.message
                : "Unable to load analytics overview."}
            </p>
            <button
              type="button"
              onClick={() => {
                void overviewQuery.refetch();
              }}
              className="mt-3 rounded-lg border border-black/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas"
            >
              Retry Overview
            </button>
          </section>
        ) : overview ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
                <p className="text-xs font-medium text-ink-secondary">Total Focus Time</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
                  {formatHoursMinutes(overview.total_focus_seconds)}
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  {overview.total_focus_sessions} sessions · Avg{" "}
                  {overview.average_session_seconds > 0
                    ? formatDurationLabel(overview.average_session_seconds)
                    : "0m"}
                </p>
              </article>

              <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
                <p className="text-xs font-medium text-ink-secondary">
                  Daily / Weekly / Monthly
                </p>
                <p className="mt-2 text-lg font-semibold tracking-tight text-ink-primary">
                  {formatHoursMinutes(overview.daily_focus_seconds)} ·{" "}
                  {formatHoursMinutes(overview.weekly_focus_seconds)} ·{" "}
                  {formatHoursMinutes(overview.monthly_focus_seconds)}
                </p>
                <p className="mt-1 text-xs text-ink-secondary">{wowSummary}</p>
              </article>

              <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
                <p className="text-xs font-medium text-ink-secondary">
                  Tasks & Goals Completion
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
                  {overview.task_completion_rate}% / {overview.goal_completion_rate}%
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Tasks: {overview.planned_vs_completed_tasks.completed_tasks}/
                  {overview.planned_vs_completed_tasks.eligible_tasks} (
                  {overview.planned_vs_completed_tasks.cancelled_tasks} cancelled excl.) ·
                  Goals: {overview.completed_goals_count}/
                  {overview.active_goals_count + overview.completed_goals_count}
                </p>
              </article>

              <article className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm">
                <p className="text-xs font-medium text-ink-secondary">
                  Peak Window & Consistency
                </p>
                <p className="mt-2 text-lg font-semibold tracking-tight text-ink-primary">
                  {overview.most_productive_hour_window
                    ? overview.most_productive_hour_window.label
                    : "Insufficient data"}
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Consistency: {overview.focus_consistency_days}/
                  {overview.consistency_window_days} days · Streak:{" "}
                  {overview.current_streak_days}d
                </p>
              </article>
            </div>

            {overview.most_common_distraction ? (
              <div className="rounded-xl border border-status-warning/30 bg-status-warning/10 px-4 py-3 text-xs text-ink-primary">
                Most frequent distraction:{" "}
                <strong>
                  {DISTRACTION_CATEGORY_LABELS[overview.most_common_distraction.category]}
                </strong>{" "}
                ({overview.most_common_distraction.count} logs ·{" "}
                {overview.most_common_distraction.share_percentage}% of interruptions).
              </div>
            ) : null}
          </>
        ) : null}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Analytics trend granularity" className="flex flex-wrap gap-2">
              {(
                [
                  { id: "daily14", label: "Daily (14d)" },
                  { id: "daily30", label: "Daily (30d)" },
                  { id: "weekly8", label: "Weekly (8w)" },
                  { id: "monthly6", label: "Monthly (6m)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={trendRange === tab.id}
                  onClick={() => setTrendRange(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    trendRange === tab.id
                      ? "bg-accent text-white shadow-sm"
                      : "border border-black/15 bg-surface text-ink-primary hover:bg-canvas"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="distraction-window-select" className="text-xs text-ink-secondary">
                Distraction window:
              </label>
              <select
                id="distraction-window-select"
                aria-label="Distraction analytics window"
                value={distractionDays}
                onChange={(event) => setDistractionDays(Number(event.target.value))}
                className="rounded-lg border border-black/15 bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value={14}>Last 14 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </div>
          </div>

          <FocusTrendChart
            title={activeTrendState.title}
            subtitle={activeTrendState.subtitle}
            data={activeTrendState.data}
            isLoading={activeTrendState.isLoading}
            isError={activeTrendState.isError}
            errorMessage={
              activeTrendState.error instanceof ApiError
                ? activeTrendState.error.message
                : undefined
            }
            onRetry={activeTrendState.retry}
          />
        </div>

        <DistractionBreakdownChart
          data={distractionsQuery.data}
          isLoading={distractionsQuery.isLoading}
          isError={distractionsQuery.isError}
          errorMessage={
            distractionsQuery.error instanceof ApiError
              ? distractionsQuery.error.message
              : undefined
          }
          onRetry={() => {
            void distractionsQuery.refetch();
          }}
        />
      </div>
    </AppLayout>
  );
}
