import { AppLayout } from "../components/layout/AppLayout";
import { useActiveFocusQuery } from "../hooks/useFocus";
import { ApiError } from "../services/apiClient";
import { formatCountdown } from "../utils/focusTime";

export function FocusPage() {
  const { data: activeSession, isLoading, isError, error, refetch } = useActiveFocusQuery();

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              Focus Timer
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Server-synchronized Pomodoro, break, and custom focus intervals.
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-black/10 bg-surface p-6 shadow-sm">
          {isLoading ? (
            <div className="py-8 text-center text-sm text-ink-secondary">
              Loading focus timer state...
            </div>
          ) : isError ? (
            <div className="space-y-3 rounded-lg border border-status-error/25 bg-status-error/10 p-4 text-sm text-status-error">
              <p>
                {error instanceof ApiError
                  ? error.message
                  : "Unable to load your focus timer state."}
              </p>
              <button
                type="button"
                onClick={() => {
                  void refetch();
                }}
                className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
              >
                Retry
              </button>
            </div>
          ) : activeSession ? (
            <div className="space-y-2 text-center">
              <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
                {activeSession.status === "paused" ? "Paused session" : "Active session"}
              </p>
              <p className="font-mono text-4xl font-semibold tracking-tight text-ink-primary">
                {formatCountdown(activeSession.remaining_seconds)}
              </p>
              {activeSession.task_title ? (
                <p className="text-sm text-ink-secondary">
                  Task: {activeSession.task_title}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="py-6 text-center text-sm text-ink-secondary">
              No active focus session. Ready for timer controls.
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
