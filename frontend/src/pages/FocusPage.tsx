import { useCallback, useState } from "react";
import { FocusTimerCard, extractFocusErrorMessage } from "../components/focus/FocusTimerCard";
import { AppLayout } from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import {
  useActiveFocusQuery,
  useCompleteFocusMutation,
  usePauseFocusMutation,
  useResumeFocusMutation,
  useStartFocusMutation,
  useStopFocusMutation,
} from "../hooks/useFocus";
import { useTasksQuery } from "../hooks/useTasks";
import { ApiError } from "../services/apiClient";
import type { FocusSession, FocusSessionStartPayload } from "../types/focus";

export function FocusPage() {
  const { user } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [lastCompletedSession, setLastCompletedSession] = useState<FocusSession | null>(
    null,
  );

  const activeFocusQuery = useActiveFocusQuery();
  const tasksQuery = useTasksQuery({
    page_size: 50,
    sort_by: "updated_at",
    sort_order: "desc",
  });

  const startMutation = useStartFocusMutation();
  const pauseMutation = usePauseFocusMutation();
  const resumeMutation = useResumeFocusMutation();
  const stopMutation = useStopFocusMutation();
  const completeMutation = useCompleteFocusMutation();

  const handleStart = useCallback(
    async (payload: FocusSessionStartPayload) => {
      setActionError(null);
      setLastCompletedSession(null);
      try {
        await startMutation.mutateAsync(payload);
      } catch (err) {
        setActionError(extractFocusErrorMessage(err, "Unable to start focus session."));
        // Refresh active query on 409 so any existing active session recovers cleanly
        if (err instanceof ApiError && err.statusCode === 409) {
          await activeFocusQuery.refetch();
        }
      }
    },
    [startMutation, activeFocusQuery],
  );

  const handlePause = useCallback(
    async (sessionId: string) => {
      setActionError(null);
      try {
        await pauseMutation.mutateAsync(sessionId);
      } catch (err) {
        setActionError(extractFocusErrorMessage(err, "Unable to pause focus session."));
      }
    },
    [pauseMutation],
  );

  const handleResume = useCallback(
    async (sessionId: string) => {
      setActionError(null);
      try {
        await resumeMutation.mutateAsync(sessionId);
      } catch (err) {
        setActionError(extractFocusErrorMessage(err, "Unable to resume focus session."));
      }
    },
    [resumeMutation],
  );

  const handleStop = useCallback(
    async (sessionId: string) => {
      setActionError(null);
      try {
        const stopped = await stopMutation.mutateAsync(sessionId);
        setLastCompletedSession(stopped);
      } catch (err) {
        setActionError(extractFocusErrorMessage(err, "Unable to stop focus session."));
      }
    },
    [stopMutation],
  );

  const handleComplete = useCallback(
    async (sessionId: string) => {
      setActionError(null);
      try {
        const completed = await completeMutation.mutateAsync(sessionId);
        setLastCompletedSession(completed);
      } catch (err) {
        setActionError(extractFocusErrorMessage(err, "Unable to complete focus session."));
      }
    },
    [completeMutation],
  );

  const handleResync = useCallback(async () => {
    await activeFocusQuery.refetch();
  }, [activeFocusQuery]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              Focus Timer
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Server-synchronized Pomodoro, break, and custom focus intervals.
            </p>
          </div>
        </div>

        {activeFocusQuery.isLoading ? (
          <section
            aria-label="Loading focus timer"
            className="rounded-xl border border-black/10 bg-surface p-8 text-center shadow-sm"
          >
            <p className="text-sm text-ink-secondary">Loading focus timer state...</p>
          </section>
        ) : activeFocusQuery.isError ? (
          <section className="rounded-xl border border-status-error/25 bg-status-error/10 p-6">
            <p className="text-sm font-medium text-status-error">
              {activeFocusQuery.error instanceof ApiError
                ? activeFocusQuery.error.message
                : "Unable to load your focus timer state."}
            </p>
            <button
              type="button"
              onClick={() => {
                void activeFocusQuery.refetch();
              }}
              className="mt-3 rounded-lg border border-black/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
            >
              Retry
            </button>
          </section>
        ) : (
          <FocusTimerCard
            activeSession={activeFocusQuery.data ?? null}
            tasks={tasksQuery.data?.items ?? []}
            tasksLoading={tasksQuery.isLoading}
            preferredFocusMinutes={user?.preferred_focus_minutes ?? 25}
            preferredBreakMinutes={user?.preferred_break_minutes ?? 5}
            isStarting={startMutation.isPending}
            isPausing={pauseMutation.isPending}
            isResuming={resumeMutation.isPending}
            isStopping={stopMutation.isPending}
            isCompleting={completeMutation.isPending}
            lastCompletedSession={lastCompletedSession}
            onStart={handleStart}
            onPause={handlePause}
            onResume={handleResume}
            onStop={handleStop}
            onComplete={handleComplete}
            onResync={handleResync}
            actionError={actionError}
            onClearError={() => setActionError(null)}
          />
        )}
      </div>
    </AppLayout>
  );
}
