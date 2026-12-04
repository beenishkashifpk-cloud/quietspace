import { useMemo, useState } from "react";
import { DistractionBreakdownChart } from "../components/analytics/DistractionBreakdownChart";
import {
  FocusTrendChart,
  type FocusTrendDatum,
} from "../components/analytics/FocusTrendChart";
import {
  AnalyticsIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  FlameIcon,
  SparkleCalmIcon,
} from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import { Badge, FeedbackBanner, StatCard, cn } from "../components/ui";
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
            label: item.is_partial
              ? `${item.week_start.slice(5)}*`
              : item.week_start.slice(5),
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
    const prefix =
      wow.percentage_change !== null && wow.percentage_change > 0 ? "+" : "";
    const partialNote = wow.is_current_week_partial
      ? " (current week in progress)"
      : "";
    return `${prefix}${wow.percentage_change}% vs last week (${formatHoursMinutes(wow.previous_week_seconds)})${partialNote}`;
  }, [overview]);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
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
          {overview?.timezone ? (
            <Badge tone="accent" dot>
              {overview.timezone}
            </Badge>
          ) : null}
        </div>

        {overviewQuery.isLoading ? (
          <div
            aria-label="Loading analytics overview"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {[0, 1, 2, 3].map((idx) => (
              <StatCard key={idx} label="Loading" value="—" loading />
            ))}
          </div>
        ) : overviewQuery.isError ? (
          <FeedbackBanner
            tone="error"
            message={
              overviewQuery.error instanceof ApiError
                ? overviewQuery.error.message
                : "Unable to load analytics overview."
            }
            retryLabel="Retry Overview"
            onRetry={() => {
              void overviewQuery.refetch();
            }}
          />
        ) : overview ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Focus Time"
                value={formatHoursMinutes(overview.total_focus_seconds)}
                hint={`${overview.total_focus_sessions} sessions · Avg ${
                  overview.average_session_seconds > 0
                    ? formatDurationLabel(overview.average_session_seconds)
                    : "0m"
                }`}
                icon={<ClockIcon className="h-4 w-4" />}
              />

              <StatCard
                label="Daily / Weekly / Monthly"
                value={
                  <span className="text-lg font-semibold">
                    {formatHoursMinutes(overview.daily_focus_seconds)} &middot;{" "}
                    {formatHoursMinutes(overview.weekly_focus_seconds)} &middot;{" "}
                    {formatHoursMinutes(overview.monthly_focus_seconds)}
                  </span>
                }
                hint={wowSummary}
                icon={<AnalyticsIcon className="h-4 w-4" />}
              />

              <StatCard
                label="Tasks & Goals Completion"
                value={`${overview.task_completion_rate}% / ${overview.goal_completion_rate}%`}
                hint={`Tasks: ${overview.planned_vs_completed_tasks.completed_tasks}/${overview.planned_vs_completed_tasks.eligible_tasks} (${overview.planned_vs_completed_tasks.cancelled_tasks} excl.) · Goals: ${overview.completed_goals_count}/${overview.active_goals_count + overview.completed_goals_count}`}
                icon={<CheckCircleIcon className="h-4 w-4" />}
              />

              <StatCard
                label="Peak Window & Consistency"
                value={
                  overview.most_productive_hour_window ? (
                    overview.most_productive_hour_window.label
                  ) : (
                    <span className="text-lg font-semibold">Insufficient data</span>
                  )
                }
                hint={`Consistency: ${overview.focus_consistency_days}/${overview.consistency_window_days} days · Streak: ${overview.current_streak_days}d`}
                icon={<SparkleCalmIcon className="h-4 w-4" />}
              />
            </div>

            {overview.most_common_distraction ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-status-warning/30 bg-status-warning-bg px-4 py-3 text-xs sm:text-sm text-ink-primary">
                <FlameIcon className="h-4 w-4 shrink-0 text-status-warning" />
                <span>
                  Most frequent distraction:{" "}
                  <strong>
                    {
                      DISTRACTION_CATEGORY_LABELS[
                        overview.most_common_distraction.category
                      ]
                    }
                  </strong>{" "}
                  ({overview.most_common_distraction.count} logs &middot;{" "}
                  {overview.most_common_distraction.share_percentage}% of interruptions).
                </span>
              </div>
            ) : null}
          </>
        ) : null}

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Analytics trend granularity"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-subtle p-1"
            >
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
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150",
                    trendRange === tab.id
                      ? "bg-surface text-ink-primary shadow-sm border border-line/70"
                      : "text-ink-secondary hover:text-ink-primary border border-transparent",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="distraction-window-select"
                className="text-xs font-medium text-ink-secondary"
              >
                Distraction window:
              </label>
              <div className="relative">
                <select
                  id="distraction-window-select"
                  aria-label="Distraction analytics window"
                  value={distractionDays}
                  onChange={(event) =>
                    setDistractionDays(Number(event.target.value))
                  }
                  className="h-9 appearance-none rounded-xl border border-line bg-surface pl-3 pr-8 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  <option value={14}>Last 14 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              </div>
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
