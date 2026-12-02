import type { Task, TaskPriority, TaskStatus } from "../../types/task";
import { formatDisplayDateTime, isTaskOverdue } from "../../utils/dateTime";

interface TaskListProps {
  tasks: Task[];
  total: number;
  page: number;
  totalPages: number;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage: string | null;
  hasActiveFilters: boolean;
  togglingTaskId: string | null;
  onRetry: () => void;
  onClearFilters: () => void;
  onCreateClick: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onToggleComplete: (task: Task) => void;
  onPageChange: (nextPage: number) => void;
}

const PRIORITY_STYLES: Record<TaskPriority, { label: string; className: string }> = {
  urgent: {
    label: "Urgent",
    className: "border-status-error/30 bg-status-error/10 text-status-error",
  },
  high: {
    label: "High",
    className: "border-status-warning/40 bg-status-warning/15 text-ink-primary",
  },
  medium: {
    label: "Medium",
    className: "border-accent/30 bg-accent/10 text-accent",
  },
  low: {
    label: "Low",
    className: "border-black/10 bg-canvas text-ink-secondary",
  },
};

const STATUS_STYLES: Record<TaskStatus, { label: string; className: string }> = {
  pending: {
    label: "Pending",
    className: "border-black/10 bg-canvas text-ink-secondary",
  },
  in_progress: {
    label: "In progress",
    className: "border-accent/30 bg-accent/10 text-accent",
  },
  completed: {
    label: "Completed",
    className: "border-status-success/30 bg-status-success/10 text-status-success",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-black/10 bg-black/5 text-ink-secondary",
  },
};

export function TaskList({
  tasks,
  total,
  page,
  totalPages,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  hasActiveFilters,
  togglingTaskId,
  onRetry,
  onClearFilters,
  onCreateClick,
  onEdit,
  onDelete,
  onToggleComplete,
  onPageChange,
}: TaskListProps) {
  if (isLoading) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading tasks">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-2xl border border-black/10 bg-surface p-5"
          >
            <div className="h-4 w-1/3 rounded bg-black/10" />
            <div className="mt-3 h-3 w-2/3 rounded bg-black/5" />
          </div>
        ))}
        <span className="sr-only">Loading tasks...</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-status-error/30 bg-surface p-6 shadow-sm"
      >
        <h2 className="text-base font-semibold text-status-error">
          Unable to load tasks
        </h2>
        <p className="mt-1 text-sm text-ink-secondary">
          {errorMessage ?? "Something went wrong while fetching your tasks."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
        >
          Retry
        </button>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="rounded-2xl border border-black/10 bg-surface p-10 text-center shadow-sm">
        <h2 className="text-lg font-semibold tracking-tight">
          {hasActiveFilters ? "No tasks match your filters" : "No tasks yet"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
          {hasActiveFilters
            ? "Try adjusting your search query, status, or priority filters."
            : "Create your first task to start organizing your deadlines and priorities."}
        </p>
        <div className="mt-5 flex justify-center gap-3">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary transition hover:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
            >
              Clear filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onCreateClick}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
            >
              Create your first task
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1 text-xs text-ink-secondary">
        <span>
          {total} {total === 1 ? "task" : "tasks"} found
        </span>
        {isFetching && <span aria-live="polite">Refreshing...</span>}
      </div>

      <ul className="space-y-3">
        {tasks.map((task) => {
          const priorityBadge = PRIORITY_STYLES[task.priority];
          const statusBadge = STATUS_STYLES[task.status];
          const overdue = isTaskOverdue(task);
          const isCompleted = task.status === "completed";
          const isToggling = togglingTaskId === task.id;
          const formattedDue = formatDisplayDateTime(task.due_date);

          return (
            <li
              key={task.id}
              className="rounded-2xl border border-black/10 bg-surface p-4 shadow-sm transition hover:border-black/20 sm:p-5"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleComplete(task)}
                    disabled={isToggling}
                    aria-label={
                      isCompleted
                        ? `Mark "${task.title}" as pending`
                        : `Mark "${task.title}" as completed`
                    }
                    aria-pressed={isCompleted}
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border transition focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-50 ${
                      isCompleted
                        ? "border-status-success bg-status-success text-white"
                        : "border-black/25 bg-surface hover:border-accent"
                    }`}
                  >
                    {isCompleted && (
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      >
                        <path
                          d="M3.5 8.5L6.5 11.5L12.5 4.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-base font-medium leading-snug ${
                          isCompleted
                            ? "text-ink-secondary line-through"
                            : "text-ink-primary"
                        }`}
                      >
                        {task.title}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${priorityBadge.className}`}
                      >
                        {priorityBadge.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                      {overdue && (
                        <span className="inline-flex items-center rounded-full border border-status-error/30 bg-status-error/10 px-2.5 py-0.5 text-xs font-medium text-status-error">
                          Overdue
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="mt-1.5 whitespace-pre-line text-sm text-ink-secondary">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                      {formattedDue && (
                        <span className={overdue ? "font-medium text-status-error" : ""}>
                          Due: {formattedDue}
                        </span>
                      )}
                      {task.completed_at && (
                        <span>
                          Completed: {formatDisplayDateTime(task.completed_at)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => onEdit(task)}
                    className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(task)}
                    className="rounded-lg border border-status-error/30 bg-surface px-3 py-1.5 text-xs font-medium text-status-error transition hover:bg-status-error/5 focus:outline-none focus:ring-2 focus:ring-status-error focus:ring-offset-2"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {totalPages > 1 && (
        <nav
          aria-label="Task pagination"
          className="flex items-center justify-between rounded-2xl border border-black/10 bg-surface px-4 py-3 text-sm shadow-sm"
        >
          <span className="text-xs text-ink-secondary">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
