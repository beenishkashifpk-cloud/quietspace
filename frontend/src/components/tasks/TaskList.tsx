import type { Task, TaskPriority, TaskStatus } from "../../types/task";
import { formatDisplayDateTime, isTaskOverdue } from "../../utils/dateTime";
import {
  CheckIcon,
  ClockIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
} from "../icons/Icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FeedbackBanner,
  SkeletonCard,
  cn,
  type BadgeTone,
} from "../ui";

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

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; tone: BadgeTone; barClass: string }
> = {
  urgent: { label: "Urgent", tone: "danger", barClass: "bg-status-danger" },
  high: { label: "High", tone: "warning", barClass: "bg-status-warning" },
  medium: { label: "Medium", tone: "accent", barClass: "bg-accent" },
  low: { label: "Low", tone: "neutral", barClass: "bg-line-strong" },
};

const STATUS_META: Record<TaskStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending", tone: "neutral" },
  in_progress: { label: "In progress", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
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
        <SkeletonCard rows={2} />
        <SkeletonCard rows={2} />
        <SkeletonCard rows={2} />
        <span className="sr-only">Loading tasks...</span>
      </div>
    );
  }

  if (isError) {
    return (
      <FeedbackBanner
        tone="error"
        title="Unable to load tasks"
        message={errorMessage ?? "Something went wrong while fetching your tasks."}
        onRetry={onRetry}
      />
    );
  }

  if (tasks.length === 0) {
    return (
      <EmptyState
        illustration={hasActiveFilters ? "search" : "tasks"}
        title={hasActiveFilters ? "No tasks match your filters" : "No tasks yet"}
        description={
          hasActiveFilters
            ? "Try adjusting your search query, status, or priority filters."
            : "Create your first task to start organizing your deadlines and priorities."
        }
        action={
          hasActiveFilters ? (
            <Button variant="secondary" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : (
            <Button
              variant="primary"
              leftIcon={<PlusIcon className="h-4 w-4" />}
              onClick={onCreateClick}
            >
              Create your first task
            </Button>
          )
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1 text-xs font-medium text-ink-muted">
        <span className="tabular-nums">
          {total} {total === 1 ? "task" : "tasks"} found
        </span>
        {isFetching ? <span aria-live="polite">Refreshing...</span> : null}
      </div>

      <ul className="space-y-3">
        {tasks.map((task) => {
          const priorityBadge = PRIORITY_META[task.priority];
          const statusBadge = STATUS_META[task.status];
          const overdue = isTaskOverdue(task);
          const isCompleted = task.status === "completed";
          const isToggling = togglingTaskId === task.id;
          const formattedDue = formatDisplayDateTime(task.due_date);

          return (
            <li key={task.id}>
              <Card
                padding="none"
                variant="interactive"
                className={cn(
                  "relative overflow-hidden p-4 sm:p-5",
                  isCompleted && "opacity-80",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 left-0 w-1",
                    isCompleted ? "bg-status-success" : priorityBadge.barClass,
                  )}
                />

                <div className="flex flex-col gap-4 pl-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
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
                      className={cn(
                        "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all duration-150 disabled:opacity-50",
                        isCompleted
                          ? "border-status-success bg-status-success text-white shadow-sm"
                          : "border-line-strong bg-surface hover:border-accent",
                      )}
                    >
                      {isCompleted ? <CheckIcon className="h-3.5 w-3.5" /> : null}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={cn(
                            "text-base font-medium leading-snug tracking-[-0.01em]",
                            isCompleted
                              ? "text-ink-muted line-through"
                              : "text-ink-primary",
                          )}
                        >
                          {task.title}
                        </h3>
                        <Badge tone={priorityBadge.tone}>{priorityBadge.label}</Badge>
                        <Badge tone={statusBadge.tone} dot>
                          {statusBadge.label}
                        </Badge>
                        {overdue ? <Badge tone="danger">Overdue</Badge> : null}
                      </div>

                      {task.description ? (
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                          {task.description}
                        </p>
                      ) : null}

                      {(formattedDue || task.completed_at) ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                          {formattedDue ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5",
                                overdue && "font-medium text-status-danger",
                              )}
                            >
                              <ClockIcon className="h-3.5 w-3.5" />
                              <span>Due: {formattedDue}</span>
                            </span>
                          ) : null}
                          {task.completed_at ? (
                            <span>
                              Completed: {formatDisplayDateTime(task.completed_at)}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<EditIcon className="h-3.5 w-3.5" />}
                      onClick={() => onEdit(task)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger-outline"
                      size="sm"
                      leftIcon={<TrashIcon className="h-3.5 w-3.5" />}
                      onClick={() => onDelete(task)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      {totalPages > 1 ? (
        <nav
          aria-label="Task pagination"
          className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 text-sm shadow-card"
        >
          <span className="text-xs text-ink-muted tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
