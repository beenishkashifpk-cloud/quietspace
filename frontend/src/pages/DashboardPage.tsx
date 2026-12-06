import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { FocusTrendDatum } from "../components/analytics/FocusTrendChart";

const FocusTrendChart = lazy(() =>
  import("../components/analytics/FocusTrendChart").then((m) => ({
    default: m.FocusTrendChart,
  })),
);
import {
  CheckCircleIcon,
  ClockIcon,
  FlameIcon,
  GoalsIcon,
  PlayIcon,
  PlusIcon,
  SparkleCalmIcon,
  TasksIcon,
} from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import {
  Badge,
  Card,
  EmptyState,
  FeedbackBanner,
  ProgressBar,
  Skeleton,
  StatCard,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import {
  useAnalyticsOverviewQuery,
  useDailyAnalyticsQuery,
} from "../hooks/useAnalytics";
import { useActiveFocusQuery } from "../hooks/useFocus";
import { useGoalsQuery } from "../hooks/useGoals";
import { useTasksQuery } from "../hooks/useTasks";
import { ApiError } from "../services/apiClient";
import { DISTRACTION_CATEGORY_LABELS } from "../types/distraction";
import type { TaskPriority } from "../types/task";
import { formatDisplayDateTime, isTaskOverdue } from "../utils/dateTime";
import {
  computeLiveRemainingSeconds,
  computeRemainingTargetMs,
  formatCountdown,
  formatHoursMinutes,
} from "../utils/focusTime";

function getTimeGreeting(timezone?: string): { greeting: string; formattedDate: string } {
  const now = new Date();
  let hour = now.getHours();
  let formattedDate = "";

  try {
    const hourParts = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: timezone || undefined,
    }).format(now);
    const parsed = Number.parseInt(hourParts, 10);
    if (!Number.isNaN(parsed)) {
      hour = parsed % 24;
    }
    formattedDate = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: timezone || undefined,
    }).format(now);
  } catch {
    formattedDate = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }

  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return { greeting, formattedDate };
}

const PRIORITY_BADGE_TONE: Record<
  TaskPriority,
  "danger" | "warning" | "info" | "neutral"
> = {
  urgent: "danger",
  high: "warning",
  medium: "info",
  low: "neutral",
};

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
  const upcomingTasksQuery = useTasksQuery({
    status: "pending",
    sort_by: "due_date",
    sort_order: "asc",
    page: 1,
    page_size: 4,
  });

  const overview = overviewQuery.data;
  const activeSession = activeFocusQuery.data;
  const activeGoals = activeGoalsQuery.data?.items ?? [];
  const upcomingTasks = upcomingTasksQuery.data?.items ?? [];

  const [nowMs, setNowMs] = useState(() => Date.now());
  const targetEndMs = useMemo(() => {
    if (!activeSession || activeSession.status !== "active") {
      return null;
    }
    return computeRemainingTargetMs(activeSession, Date.now());
  }, [activeSession]);

  useEffect(() => {
    if (!activeSession || activeSession.status !== "active") {
      return;
    }
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  const liveRemaining = activeSession
    ? computeLiveRemainingSeconds(activeSession, targetEndMs, nowMs)
    : 0;

  const sessionProgressPct = activeSession
    ? Math.min(
        100,
        Math.max(
          0,
          ((activeSession.planned_duration - liveRemaining) /
            Math.max(1, activeSession.planned_duration)) *
            100,
        ),
      )
    : 0;

  const trendData: FocusTrendDatum[] = (dailyQuery.data?.items ?? []).map(
    (point) => ({
      label: point.date.slice(5),
      focusMinutes: Math.round(point.focus_seconds / 60),
      completedTasks: point.completed_tasks,
    }),
  );

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  const { greeting, formattedDate } = getTimeGreeting(user?.timezone);

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Workspace Command Header */}
        <Card padding="md">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span className="font-medium text-accent-ink">{formattedDate}</span>
                <span aria-hidden="true">&middot;</span>
                <span>Signed in as {user?.name}</span>
              </div>

              <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
                {greeting}, {firstName}
              </h1>

              <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
                Default cadence: {user?.preferred_focus_minutes ?? 25}m focus /{" "}
                {user?.preferred_break_minutes ?? 5}m recovery &middot;{" "}
                {user?.timezone ?? "UTC"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/focus"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
              >
                <PlayIcon className="h-4 w-4" />
                <span>{activeSession ? "Resume Timer" : "Start Focus"}</span>
              </Link>
              <Link
                to="/tasks"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium text-ink-primary shadow-sm transition-colors hover:border-line-strong hover:bg-subtle"
              >
                <TasksIcon className="h-4 w-4 text-ink-secondary" />
                <span>Tasks</span>
              </Link>
            </div>
          </div>

          {activeSession ? (
            <div className="mt-5 rounded-2xl border border-accent/30 bg-accent-soft/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={activeSession.status === "paused" ? "warning" : "accent"}
                      dot
                    >
                      {activeSession.status === "paused"
                        ? "Paused Focus Session"
                        : "Active Focus Session"}
                    </Badge>
                    <span className="text-xs text-ink-muted capitalize">
                      {activeSession.session_type.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-ink-primary">
                    {activeSession.task_title ?? "Unlinked focus block"} &middot;
                    Remaining{" "}
                    <span className="font-mono font-semibold tabular-nums text-accent-ink">
                      {formatCountdown(liveRemaining)}
                    </span>
                  </p>
                </div>

                <Link
                  to="/focus"
                  className="inline-flex h-9 items-center justify-center rounded-xl bg-accent px-3.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                >
                  Open Timer
                </Link>
              </div>

              <ProgressBar
                value={sessionProgressPct}
                max={100}
                size="sm"
                tone={activeSession.status === "paused" ? "warning" : "accent"}
                ariaLabel="Active session progress"
                className="mt-3"
              />
            </div>
          ) : null}
        </Card>

        {/* 4 Equal-Height KPI StatCards */}
        {overviewQuery.isLoading ? (
          <div
            aria-label="Loading workspace metrics"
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
                ? `Analytics summary unavailable (${overviewQuery.error.message}).`
                : "Unable to load live metrics summary."
            }
            onRetry={() => void overviewQuery.refetch()}
          />
        ) : overview ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Today's Focus"
              value={formatHoursMinutes(overview.daily_focus_seconds)}
              hint={`This week: ${formatHoursMinutes(overview.weekly_focus_seconds)}`}
              icon={<ClockIcon className="h-4 w-4" />}
            />

            <StatCard
              label="Focus Streak"
              value={`${overview.current_streak_days} ${
                overview.current_streak_days === 1 ? "day" : "days"
              }`}
              hint={`${overview.focus_consistency_days}/${overview.consistency_window_days} active days (30d)`}
              icon={<FlameIcon className="h-4 w-4" />}
            />

            <StatCard
              label="Task Completion"
              value={`${overview.task_completion_rate}%`}
              hint={`${overview.planned_vs_completed_tasks.completed_tasks} of ${overview.planned_vs_completed_tasks.eligible_tasks} active tasks`}
              icon={<CheckCircleIcon className="h-4 w-4" />}
            />

            <StatCard
              label="Top Blocker / Peak Hour"
              value={
                overview.most_productive_hour_window ? (
                  overview.most_productive_hour_window.label
                ) : (
                  <span className="text-lg font-semibold">No focus data yet</span>
                )
              }
              hint={`Distraction: ${
                overview.most_common_distraction
                  ? `${DISTRACTION_CATEGORY_LABELS[overview.most_common_distraction.category]} (${overview.most_common_distraction.share_percentage}%)`
                  : "None logged"
              }`}
              icon={<SparkleCalmIcon className="h-4 w-4" />}
            />
          </div>
        ) : null}

        {/* Primary Pulse + Active Goals Row */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Suspense
              fallback={
                <Card padding="md">
                  <Skeleton className="h-64 w-full rounded-xl" />
                </Card>
              }
            >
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
                emptyAction={
                  <Link
                    to="/focus"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                  >
                    <PlayIcon className="h-3.5 w-3.5" />
                    <span>Start a focus session</span>
                  </Link>
                }
              />
            </Suspense>
          </div>

          <section aria-label="Active goals summary" className="lg:col-span-4">
            <Card padding="md" className="flex h-full flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GoalsIcon className="h-4 w-4 text-accent-ink" />
                    <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
                      Active Goals
                    </h2>
                  </div>
                  <Link
                    to="/goals"
                    className="text-xs font-semibold text-accent-ink hover:underline"
                  >
                    Manage
                  </Link>
                </div>

                {activeGoalsQuery.isLoading ? (
                  <div className="mt-4 space-y-2.5">
                    <Skeleton className="h-14 w-full rounded-xl" />
                    <Skeleton className="h-14 w-full rounded-xl" />
                  </div>
                ) : activeGoals.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState
                      illustration="goals"
                      compact
                      title="No active goals"
                      description="Set a daily or weekly focus target to track momentum."
                      action={
                        <Link
                          to="/goals"
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle"
                        >
                          <PlusIcon className="h-3.5 w-3.5" />
                          <span>Create goal</span>
                        </Link>
                      }
                    />
                  </div>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {activeGoals.map((goal) => (
                      <li
                        key={goal.id}
                        className="rounded-xl border border-line bg-subtle/50 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-ink-primary">
                            {goal.title}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-accent-ink">
                            {goal.progress_percentage}%
                          </span>
                        </div>
                        <ProgressBar
                          value={goal.progress_percentage}
                          max={100}
                          size="sm"
                          tone={goal.progress_percentage >= 100 ? "success" : "accent"}
                          ariaLabel={`${goal.title} progress`}
                          className="mt-2"
                        />
                        <p className="mt-1.5 text-[11px] text-ink-muted capitalize">
                          {goal.period_type} &middot; {goal.current_value} /{" "}
                          {goal.target_value}{" "}
                          {goal.metric_type === "focus_minutes" ? "min" : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-5 border-t border-line pt-3.5 flex items-center justify-between text-xs text-ink-muted">
                <span>Full breakdown</span>
                <Link
                  to="/analytics"
                  className="font-medium text-accent-ink hover:underline"
                >
                  Open Intelligence &rarr;
                </Link>
              </div>
            </Card>
          </section>
        </div>

        {/* Upcoming Pending Tasks Queue */}
        <section aria-label="Upcoming tasks">
          <Card padding="md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TasksIcon className="h-4 w-4 text-accent-ink" />
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
                    Upcoming Tasks
                  </h2>
                </div>
              </div>
              <Link
                to="/tasks"
                className="text-xs font-semibold text-accent-ink hover:underline"
              >
                View all tasks &rarr;
              </Link>
            </div>

            {upcomingTasksQuery.isLoading ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : upcomingTasks.length === 0 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong bg-subtle/40 px-4 py-4">
                <p className="text-xs sm:text-sm text-ink-secondary">
                  No pending tasks queued right now. Add a task to schedule deadlines or
                  link it to your next focus session.
                </p>
                <Link
                  to="/tasks"
                  className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle"
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  <span>Add task</span>
                </Link>
              </div>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {upcomingTasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle/45 px-4 py-3 transition-colors hover:border-line-strong"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-primary">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {task.due_date
                            ? `${overdue ? "Overdue · " : "Due "}${formatDisplayDateTime(task.due_date)}`
                            : "No due date"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {overdue ? <Badge tone="danger">Overdue</Badge> : null}
                        <Badge tone={PRIORITY_BADGE_TONE[task.priority]}>
                          {task.priority}
                        </Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </AppLayout>
  );
}
