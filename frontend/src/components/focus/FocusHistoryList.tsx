import type {
  FocusSession,
  FocusSessionStatus,
  FocusSessionType,
} from "../../types/focus";
import { formatDisplayDateTime } from "../../utils/dateTime";
import { formatDurationLabel } from "../../utils/focusTime";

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

const TYPE_BADGES: Record<FocusSessionType, { label: string; className: string }> = {
  focus: {
    label: "Focus",
    className: "border-accent/30 bg-accent/10 text-accent",
  },
  short_break: {
    label: "Short Break",
    className: "border-status-success/30 bg-status-success/10 text-status-success",
  },
  long_break: {
    label: "Long Break",
    className: "border-status-warning/40 bg-status-warning/15 text-ink-primary",
  },
};

const STATUS_BADGES: Record<FocusSessionStatus, { label: string; className: string }> = {
  completed: {
    label: "Completed",
    className: "border-status-success/30 bg-status-success/10 text-status-success",
  },
  stopped: {
    label: "Stopped",
    className: "border-status-warning/40 bg-status-warning/15 text-ink-primary",
  },
  active: {
    label: "Active",
    className: "border-accent/30 bg-accent/10 text-accent",
  },
  paused: {
    label: "Paused",
    className: "border-black/15 bg-canvas text-ink-secondary",
  },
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
    <section
      aria-label="Focus session history"
      className="rounded-xl border border-black/10 bg-surface p-6 shadow-sm"
    >
      <div className="flex flex-col gap-4 border-b border-black/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
            Session History
          </h2>
          <p className="text-xs text-ink-secondary">
            Review recorded intervals and filter by session type or outcome.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="all">All types</option>
            <option value="focus">Focus</option>
            <option value="short_break">Short Break</option>
            <option value="long_break">Long Break</option>
          </select>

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
            className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="stopped">Stopped</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="rounded-lg border border-black/15 bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {isLoading ? (
        <div
          aria-label="Loading session history"
          className="space-y-3 py-6"
        >
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-16 animate-pulse rounded-lg border border-black/5 bg-canvas"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-4 rounded-lg border border-status-error/25 bg-status-error/10 p-4">
          <p className="text-sm font-medium text-status-error">
            {errorMessage ?? "Unable to load focus session history."}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
          >
            Retry History
          </button>
        </div>
      ) : sessions.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm font-medium text-ink-primary">
            {hasActiveFilters
              ? "No focus sessions match these filters."
              : "No focus sessions recorded yet."}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {hasActiveFilters
              ? "Try clearing or changing your type and status filters."
              : "Start a timer above to log your first deep work interval."}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-4 rounded-lg border border-black/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <ul className="divide-y divide-black/10" aria-busy={isFetching}>
            {sessions.map((session) => {
              const typeBadge = TYPE_BADGES[session.session_type];
              const statusBadge = STATUS_BADGES[session.status];
              const canDelete =
                session.status === "completed" || session.status === "stopped";

              return (
                <li
                  key={session.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${typeBadge.className}`}
                      >
                        {typeBadge.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                      {session.task_title ? (
                        <span className="truncate text-sm font-medium text-ink-primary">
                          {session.task_title}
                        </span>
                      ) : (
                        <span className="text-sm text-ink-secondary">
                          Unlinked session
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                      <span>
                        Recorded:{" "}
                        <strong className="font-medium text-ink-primary">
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
                      <button
                        type="button"
                        onClick={() => onDelete(session)}
                        aria-label={`Delete session ${session.task_title ?? session.session_type}`}
                        className="rounded-lg border border-status-error/30 bg-surface px-3 py-1.5 text-xs font-medium text-status-error transition hover:bg-status-error/10"
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-black/10 pt-4 sm:flex-row">
            <p className="text-xs text-ink-secondary">
              Page {page} of {Math.max(1, totalPages)} ({total}{" "}
              {total === 1 ? "session" : "sessions"})
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || isFetching}
                onClick={() => onPageChange(page - 1)}
                className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages || isFetching}
                onClick={() => onPageChange(page + 1)}
                className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
