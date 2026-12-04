import type {
  FocusSession,
  FocusSessionStatus,
  FocusSessionType,
} from "../../types/focus";
import { formatDisplayDateTime } from "../../utils/dateTime";
import { formatDurationLabel } from "../../utils/focusTime";
import { ChevronDownIcon, ClockIcon, TrashIcon } from "../icons/Icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FeedbackBanner,
  Skeleton,
  type BadgeTone,
} from "../ui";

export interface FocusHistoryFilterState {
  status: "all" | FocusSessionStatus;
  sessionType: "all" | FocusSessionType;
}

interface FocusHistoryListProps {
  sessions: FocusSession[];
  total: number;
  page: number;
  totalPages: number;
  filters: FocusHistoryFilterState;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage: string | null;
  onFilterChange: (patch: Partial<FocusHistoryFilterState>) => void;
  onClearFilters: () => void;
  onRetry: () => void;
  onDelete: (session: FocusSession) => void;
  onPageChange: (nextPage: number) => void;
}

const TYPE_META: Record<FocusSessionType, { label: string; tone: BadgeTone }> = {
  focus: { label: "Focus", tone: "accent" },
  short_break: { label: "Short Break", tone: "success" },
  long_break: { label: "Long Break", tone: "info" },
};

const STATUS_META: Record<FocusSessionStatus, { label: string; tone: BadgeTone }> = {
  completed: { label: "Completed", tone: "success" },
  stopped: { label: "Stopped", tone: "warning" },
  active: { label: "Active", tone: "accent" },
  paused: { label: "Paused", tone: "neutral" },
};

export function FocusHistoryList({
  sessions,
  total,
  page,
  totalPages,
  filters,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onFilterChange,
  onClearFilters,
  onRetry,
  onDelete,
  onPageChange,
}: FocusHistoryListProps) {
  const hasActiveFilters =
    filters.status !== "all" || filters.sessionType !== "all";

  return (
    <section aria-label="Focus session history">
      <Card padding="md">
        <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-subtle text-ink-secondary">
              <ClockIcon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
                Session History
              </h2>
              <p className="text-xs text-ink-secondary">
                Recorded intervals filtered by session type or outcome.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <label htmlFor="history-type-filter" className="sr-only">
                Filter by session type
              </label>
              <select
                id="history-type-filter"
                aria-label="Filter by session type"
                value={filters.sessionType}
                onChange={(event) =>
                  onFilterChange({
                    sessionType: event.target.value as FocusHistoryFilterState["sessionType"],
                  })
                }
                className="h-9 appearance-none rounded-xl border border-line bg-surface pl-3 pr-8 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="all">All types</option>
                <option value="focus">Focus</option>
                <option value="short_break">Short Break</option>
                <option value="long_break">Long Break</option>
              </select>
              <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            </div>

            <div className="relative">
              <label htmlFor="history-status-filter" className="sr-only">
                Filter by session status
              </label>
              <select
                id="history-status-filter"
                aria-label="Filter by session status"
                value={filters.status}
                onChange={(event) =>
                  onFilterChange({
                    status: event.target.value as FocusHistoryFilterState["status"],
                  })
                }
                className="h-9 appearance-none rounded-xl border border-line bg-surface pl-3 pr-8 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="all">All statuses</option>
                <option value="completed">Completed</option>
                <option value="stopped">Stopped</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
              <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            </div>

            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" onClick={onClearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>

        {isLoading ? (
          <div aria-label="Loading session history" className="space-y-3 py-5">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : isError ? (
          <FeedbackBanner
            tone="error"
            message={errorMessage ?? "Unable to load focus session history."}
            retryLabel="Retry History"
            onRetry={onRetry}
            className="mt-4"
          />
        ) : sessions.length === 0 ? (
          <EmptyState
            illustration="focus"
            compact
            className="mt-4"
            title={
              hasActiveFilters
                ? "No focus sessions match these filters."
                : "No focus sessions recorded yet."
            }
            description={
              hasActiveFilters
                ? "Try clearing or changing your type and status filters."
                : "Start a timer above to log your first deep work interval."
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={onClearFilters}>
                  Reset filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-line" aria-busy={isFetching}>
              {sessions.map((session) => {
                const typeBadge = TYPE_META[session.session_type];
                const statusBadge = STATUS_META[session.status];
                const canDelete =
                  session.status === "completed" || session.status === "stopped";

                return (
                  <li
                    key={session.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={typeBadge.tone}>{typeBadge.label}</Badge>
                        <Badge tone={statusBadge.tone} dot>
                          {statusBadge.label}
                        </Badge>
                        {session.task_title ? (
                          <span className="truncate text-sm font-medium text-ink-primary">
                            {session.task_title}
                          </span>
                        ) : (
                          <span className="text-sm text-ink-muted">
                            Unlinked session
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                        <span className="tabular-nums">
                          Recorded:{" "}
                          <strong className="font-semibold text-ink-primary">
                            {formatDurationLabel(session.actual_duration)}
                          </strong>{" "}
                          / {formatDurationLabel(session.planned_duration)} planned
                        </span>
                        <span>Started: {formatDisplayDateTime(session.started_at)}</span>
                        {session.ended_at ? (
                          <span>Ended: {formatDisplayDateTime(session.ended_at)}</span>
                        ) : null}
                      </div>
                    </div>

                    {canDelete ? (
                      <div className="flex shrink-0 items-center">
                        <Button
                          variant="danger-outline"
                          size="sm"
                          aria-label={`Delete session ${session.task_title ?? session.session_type}`}
                          leftIcon={<TrashIcon className="h-3.5 w-3.5" />}
                          onClick={() => onDelete(session)}
                        >
                          Delete
                        </Button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 sm:flex-row">
              <p className="text-xs text-ink-muted tabular-nums">
                Page {page} of {Math.max(1, totalPages)} ({total}{" "}
                {total === 1 ? "session" : "sessions"})
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1 || isFetching}
                  onClick={() => onPageChange(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => onPageChange(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </section>
  );
}
