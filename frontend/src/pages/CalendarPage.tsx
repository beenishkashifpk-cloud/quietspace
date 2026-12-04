import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  TasksIcon,
} from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import {
  Badge,
  Button,
  Card,
  FeedbackBanner,
  Skeleton,
  cn,
  type BadgeTone,
} from "../components/ui";
import { useTasksQuery, useUpdateTaskMutation } from "../hooks/useTasks";
import { ApiError } from "../services/apiClient";
import type { Task, TaskPriority } from "../types/task";
import { formatDisplayDateTime, isTaskOverdue } from "../utils/dateTime";

type CalendarViewMode = "day" | "week" | "month";

const PRIORITY_DOT_TONE: Record<TaskPriority, BadgeTone> = {
  urgent: "danger",
  high: "warning",
  medium: "accent",
  low: "neutral",
};

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCalendarWindow(anchor: Date, mode: CalendarViewMode): {
  start: Date;
  end: Date;
  days: Date[];
  title: string;
} {
  if (mode === "day") {
    const start = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate(),
      0,
      0,
      0,
      0,
    );
    const end = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate(),
      23,
      59,
      59,
      999,
    );
    return {
      start,
      end,
      days: [start],
      title: start.toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    };
  }

  if (mode === "week") {
    const weekday = anchor.getDay();
    const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
    const start = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + diffToMonday,
      0,
      0,
      0,
      0,
    );
    const days: Date[] = [];
    for (let i = 0; i < 7; i += 1) {
      days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }
    const endDay = days[6];
    const end = new Date(
      endDay.getFullYear(),
      endDay.getMonth(),
      endDay.getDate(),
      23,
      59,
      59,
      999,
    );
    const startLabel = start.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
    const endLabel = endDay.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    return { start, end, days, title: `${startLabel} – ${endLabel}` };
  }

  const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
  const daysInMonth = new Date(
    anchor.getFullYear(),
    anchor.getMonth() + 1,
    0,
  ).getDate();
  const days: Date[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    days.push(new Date(anchor.getFullYear(), anchor.getMonth(), d));
  }
  const end = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    daysInMonth,
    23,
    59,
    59,
    999,
  );
  const title = start.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  return { start, end, days, title };
}

function shiftAnchor(anchor: Date, mode: CalendarViewMode, step: -1 | 1): Date {
  if (mode === "day") {
    return new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + step);
  }
  if (mode === "week") {
    return new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + step * 7,
    );
  }
  return new Date(anchor.getFullYear(), anchor.getMonth() + step, 1);
}

export function CalendarPage() {
  const [viewMode, setViewMode] = useState<CalendarViewMode>("week");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const windowInfo = useMemo(
    () => getCalendarWindow(anchorDate, viewMode),
    [anchorDate, viewMode],
  );

  const tasksQuery = useTasksQuery({
    due_from: windowInfo.start.toISOString(),
    due_to: windowInfo.end.toISOString(),
    sort_by: "due_date",
    sort_order: "asc",
    page: 1,
    page_size: 100,
  });

  const updateMutation = useUpdateTaskMutation();

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasksQuery.data?.items ?? []) {
      if (!task.due_date) {
        continue;
      }
      const key = toLocalDateKey(new Date(task.due_date));
      const existing = map.get(key) ?? [];
      existing.push(task);
      map.set(key, existing);
    }
    return map;
  }, [tasksQuery.data?.items]);

  const handleToggleComplete = async (task: Task) => {
    setTogglingId(task.id);
    try {
      await updateMutation.mutateAsync({
        taskId: task.id,
        payload: {
          status: task.status === "completed" ? "pending" : "completed",
        },
      });
    } finally {
      setTogglingId(null);
    }
  };

  const todayKey = toLocalDateKey(new Date());
  const totalScheduled = tasksQuery.data?.items.length ?? 0;

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
              Calendar
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Plan daily, weekly, and monthly task deadlines.
            </p>
          </div>
          <Link
            to="/tasks"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink-primary shadow-sm transition-colors hover:border-line-strong hover:bg-subtle"
          >
            <TasksIcon className="h-4 w-4 text-ink-secondary" />
            <span>Manage All Tasks</span>
          </Link>
        </div>

        <section aria-label="Calendar controls">
          <Card
            padding="sm"
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-subtle p-1">
                <button
                  type="button"
                  onClick={() => setAnchorDate((d) => shiftAnchor(d, viewMode, -1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary"
                >
                  <ChevronLeftIcon className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date())}
                  className="inline-flex h-8 items-center rounded-lg bg-surface px-3 text-xs font-semibold text-ink-primary shadow-sm"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate((d) => shiftAnchor(d, viewMode, 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink-primary"
                >
                  <span>Next</span>
                  <ChevronRightIcon className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2 pl-1">
                <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink-primary sm:text-base">
                  {windowInfo.title}
                </h2>
                {!tasksQuery.isLoading && !tasksQuery.isError ? (
                  <Badge tone="neutral" size="sm">
                    {totalScheduled} scheduled
                  </Badge>
                ) : null}
              </div>
            </div>

            <div
              role="group"
              aria-label="Calendar view mode"
              className="inline-flex items-center gap-1 self-start rounded-xl border border-line bg-subtle p-1 sm:self-auto"
            >
              {(["day", "week", "month"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all duration-150",
                    viewMode === mode
                      ? "bg-surface text-ink-primary shadow-sm border border-line/70"
                      : "text-ink-secondary hover:text-ink-primary border border-transparent",
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </Card>
        </section>

        {tasksQuery.isLoading ? (
          <div
            aria-label="Loading scheduled tasks"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-36 w-full rounded-2xl" />
            ))}
          </div>
        ) : tasksQuery.isError ? (
          <FeedbackBanner
            tone="error"
            message={
              tasksQuery.error instanceof ApiError
                ? tasksQuery.error.message
                : "Unable to load scheduled tasks."
            }
            onRetry={() => {
              void tasksQuery.refetch();
            }}
          />
        ) : (
          <div className="space-y-4">
            {totalScheduled === 0 ? (
              <div className="rounded-2xl border border-dashed border-line-strong bg-surface/65 px-4 py-4 text-center text-xs sm:text-sm text-ink-secondary">
                No tasks with due dates scheduled in this window.
              </div>
            ) : null}

            <div
              className={cn(
                "grid gap-3",
                viewMode === "day"
                  ? "grid-cols-1"
                  : viewMode === "week"
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
                    : "grid-cols-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7",
              )}
            >
              {windowInfo.days.map((day) => {
                const key = toLocalDateKey(day);
                const dayTasks = tasksByDate.get(key) ?? [];
                const isToday = key === todayKey;

                return (
                  <article
                    key={key}
                    aria-label={`Schedule for ${key}`}
                    className={cn(
                      "flex min-w-0 flex-col overflow-hidden rounded-2xl border p-3.5 transition-colors",
                      isToday
                        ? "border-accent/45 bg-accent-soft/35 shadow-card"
                        : "border-line bg-surface shadow-card",
                    )}
                  >
                    <header className="mb-2.5 flex items-center justify-between border-b border-line pb-2">
                      <div className="flex items-center gap-1.5">
                        {isToday ? (
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 rounded-full bg-accent"
                          />
                        ) : null}
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            isToday ? "text-accent-ink" : "text-ink-primary",
                          )}
                        >
                          {day.toLocaleDateString(undefined, {
                            weekday: "short",
                            day: "numeric",
                            month: viewMode === "month" ? undefined : "short",
                          })}
                        </span>
                      </div>
                      {dayTasks.length > 0 ? (
                        <Badge tone="accent" size="sm">
                          {dayTasks.length}
                        </Badge>
                      ) : null}
                    </header>

                    {dayTasks.length === 0 ? (
                      <p className="py-3 text-[11px] text-ink-muted">No deadlines</p>
                    ) : (
                      <ul className="space-y-2">
                        {dayTasks.map((task) => {
                          const completed = task.status === "completed";
                          const overdue = isTaskOverdue(task);
                          return (
                            <li
                              key={task.id}
                              className="min-w-0 overflow-hidden rounded-xl border border-line bg-subtle/60 p-2.5 text-xs"
                            >
                              <div
                                className={cn(
                                  "min-w-0 gap-2",
                                  viewMode === "day"
                                    ? "flex items-center justify-between"
                                    : "space-y-2",
                                )}
                              >
                                <p
                                  className={cn(
                                    "min-w-0 break-words font-medium leading-snug",
                                    completed
                                      ? "text-ink-muted line-through"
                                      : "text-ink-primary",
                                  )}
                                >
                                  {task.title}
                                </p>
                                {viewMode === "day" ? (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={togglingId === task.id}
                                    onClick={() => {
                                      void handleToggleComplete(task);
                                    }}
                                    aria-label={
                                      completed
                                        ? `Reopen ${task.title}`
                                        : `Mark ${task.title} complete`
                                    }
                                    className="h-6 shrink-0 px-2 text-[10px]"
                                  >
                                    {completed ? "Undo" : "Done"}
                                  </Button>
                                ) : null}
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge
                                    tone={PRIORITY_DOT_TONE[task.priority]}
                                    size="sm"
                                  >
                                    {task.priority}
                                  </Badge>
                                  {overdue ? (
                                    <Badge tone="danger" size="sm">
                                      Overdue
                                    </Badge>
                                  ) : null}
                                  {task.due_date && viewMode === "day" ? (
                                    <span className="text-[11px] text-ink-muted">
                                      {formatDisplayDateTime(task.due_date)}
                                    </span>
                                  ) : null}
                                </div>
                                {viewMode !== "day" ? (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    disabled={togglingId === task.id}
                                    onClick={() => {
                                      void handleToggleComplete(task);
                                    }}
                                    aria-label={
                                      completed
                                        ? `Reopen ${task.title}`
                                        : `Mark ${task.title} complete`
                                    }
                                    className="h-6 shrink-0 px-2 text-[10px]"
                                  >
                                    {completed ? "Undo" : "Done"}
                                  </Button>
                                ) : null}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
