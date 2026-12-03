import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { useTasksQuery, useUpdateTaskMutation } from "../hooks/useTasks";
import { ApiError } from "../services/apiClient";
import type { Task } from "../types/task";
import { formatDisplayDateTime, isTaskOverdue } from "../utils/dateTime";

type CalendarViewMode = "day" | "week" | "month";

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
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              Calendar
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Plan daily, weekly, and monthly task deadlines.
            </p>
          </div>
          <Link
            to="/tasks"
            className="inline-flex items-center justify-center rounded-lg border border-black/15 bg-surface px-3.5 py-2 text-sm font-medium text-ink-primary hover:bg-canvas"
          >
            Manage All Tasks
          </Link>
        </div>

        <section
          aria-label="Calendar controls"
          className="flex flex-col gap-3 rounded-xl border border-black/10 bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnchorDate((d) => shiftAnchor(d, viewMode, -1))}
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="rounded-lg border border-black/15 bg-canvas px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate((d) => shiftAnchor(d, viewMode, 1))}
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas"
            >
              Next
            </button>
            <h2 className="ml-2 text-sm font-semibold text-ink-primary">
              {windowInfo.title}
            </h2>
          </div>

          <div role="group" aria-label="Calendar view mode" className="flex gap-1.5">
            {(["day", "week", "month"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                  viewMode === mode
                    ? "bg-accent text-white shadow-sm"
                    : "border border-black/15 bg-surface text-ink-primary hover:bg-canvas"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </section>

        {tasksQuery.isLoading ? (
          <div aria-label="Loading scheduled tasks" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-xl border border-black/10 bg-surface"
              />
            ))}
          </div>
        ) : tasksQuery.isError ? (
          <section className="rounded-xl border border-status-error/25 bg-status-error/10 p-6">
            <p className="text-sm font-medium text-status-error">
              {tasksQuery.error instanceof ApiError
                ? tasksQuery.error.message
                : "Unable to load scheduled tasks."}
            </p>
            <button
              type="button"
              onClick={() => {
                void tasksQuery.refetch();
              }}
              className="mt-3 rounded-lg border border-black/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas"
            >
              Retry
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            {totalScheduled === 0 ? (
              <div className="rounded-xl border border-dashed border-black/15 bg-surface px-4 py-3 text-center text-xs text-ink-secondary">
                No tasks with due dates scheduled in this window.
              </div>
            ) : null}

            <div
              className={`grid gap-3 ${
                viewMode === "day"
                  ? "grid-cols-1"
                  : viewMode === "week"
                    ? "sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7"
                    : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7"
              }`}
            >
              {windowInfo.days.map((day) => {
                const key = toLocalDateKey(day);
                const dayTasks = tasksByDate.get(key) ?? [];
                const isToday = key === todayKey;

                return (
                  <article
                    key={key}
                    aria-label={`Schedule for ${key}`}
                    className={`rounded-xl border p-3.5 shadow-sm ${
                      isToday
                        ? "border-accent/45 bg-accent/5"
                        : "border-black/10 bg-surface"
                    }`}
                  >
                    <header className="mb-2 flex items-center justify-between border-b border-black/10 pb-1.5">
                      <span className="text-xs font-semibold text-ink-primary">
                        {day.toLocaleDateString(undefined, {
                          weekday: "short",
                          day: "numeric",
                          month: viewMode === "month" ? undefined : "short",
                        })}
                      </span>
                      {dayTasks.length > 0 ? (
                        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
                          {dayTasks.length}
                        </span>
                      ) : null}
                    </header>

                    {dayTasks.length === 0 ? (
                      <p className="py-3 text-[11px] text-ink-secondary">No deadlines</p>
                    ) : (
                      <ul className="space-y-2">
                        {dayTasks.map((task) => {
                          const completed = task.status === "completed";
                          const overdue = isTaskOverdue(task);
                          return (
                            <li
                              key={task.id}
                              className="rounded-lg border border-black/10 bg-surface p-2 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span
                                  className={`font-medium ${
                                    completed
                                      ? "text-ink-secondary line-through"
                                      : "text-ink-primary"
                                  }`}
                                >
                                  {task.title}
                                </span>
                                <button
                                  type="button"
                                  disabled={togglingId === task.id}
                                  onClick={() => {
                                    void handleToggleComplete(task);
                                  }}
                                  aria-label={
                                    completed
                                      ? `Reopen ${task.title}`
                                      : `Mark ${task.title} complete`
                                  }
                                  className="shrink-0 rounded border border-black/15 px-1.5 py-0.5 text-[10px] font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
                                >
                                  {completed ? "Undo" : "Done"}
                                </button>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-secondary">
                                <span className="capitalize">{task.priority}</span>
                                {overdue ? (
                                  <span className="font-medium text-status-error">
                                    Overdue
                                  </span>
                                ) : null}
                                {task.due_date && viewMode === "day" ? (
                                  <span>{formatDisplayDateTime(task.due_date)}</span>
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
