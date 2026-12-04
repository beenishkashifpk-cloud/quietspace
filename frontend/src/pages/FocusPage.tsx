import { useCallback, useEffect, useState } from "react";
import { DeleteSessionDialog } from "../components/focus/DeleteSessionDialog";
import { DistractionLogger } from "../components/focus/DistractionLogger";
import {
  FocusHistoryList,
  type FocusHistoryFilterState,
} from "../components/focus/FocusHistoryList";
import {
  FocusTimerCard,
  extractFocusErrorMessage,
} from "../components/focus/FocusTimerCard";
import { AppLayout, useZenMode } from "../components/layout/AppLayout";
import { Card, FeedbackBanner, Skeleton, cn } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import {
  useActiveFocusQuery,
  useCompleteFocusMutation,
  useDeleteFocusMutation,
  useFocusHistoryQuery,
  usePauseFocusMutation,
  useResumeFocusMutation,
  useStartFocusMutation,
  useStopFocusMutation,
} from "../hooks/useFocus";
import { useTasksQuery } from "../hooks/useTasks";
import { ApiError } from "../services/apiClient";
import type {
  FocusSession,
  FocusSessionListParams,
  FocusSessionStartPayload,
} from "../types/focus";

const DEFAULT_HISTORY_FILTERS: FocusHistoryFilterState = {
  status: "all",
  sessionType: "all",
};

const HISTORY_PAGE_SIZE = 10;

function FocusStudioContent() {
  const { user } = useAuth();
  const { zenMode } = useZenMode();

  const [actionError, setActionError] = useState<string | null>(null);
  const [lastCompletedSession, setLastCompletedSession] = useState<FocusSession | null>(
    null,
  );
  const [historyFilters, setHistoryFilters] = useState<FocusHistoryFilterState>(
    DEFAULT_HISTORY_FILTERS,
  );
  const [historyPage, setHistoryPage] = useState(1);
  const [deletingSession, setDeletingSession] = useState<FocusSession | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [historyFeedback, setHistoryFeedback] = useState<string | null>(null);

  const historyParams: FocusSessionListParams = {
    status: historyFilters.status === "all" ? undefined : historyFilters.status,
    session_type:
      historyFilters.sessionType === "all" ? undefined : historyFilters.sessionType,
    page: historyPage,
    page_size: HISTORY_PAGE_SIZE,
  };

  const activeFocusQuery = useActiveFocusQuery();
  const historyQuery = useFocusHistoryQuery(historyParams);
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
  const deleteMutation = useDeleteFocusMutation();

  const totalHistoryPages = historyQuery.data?.total_pages ?? 0;

  useEffect(() => {
    if (totalHistoryPages > 0 && historyPage > totalHistoryPages) {
      setHistoryPage(totalHistoryPages);
    }
  }, [totalHistoryPages, historyPage]);

  const handleStart = useCallback(
    async (payload: FocusSessionStartPayload) => {
      setActionError(null);
      setLastCompletedSession(null);
      try {
        await startMutation.mutateAsync(payload);
      } catch (err) {
        setActionError(extractFocusErrorMessage(err, "Unable to start focus session."));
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

  const handleHistoryFilterChange = (patch: Partial<FocusHistoryFilterState>) => {
    setHistoryFilters((prev) => ({ ...prev, ...patch }));
    setHistoryPage(1);
    setHistoryFeedback(null);
  };

  const handleClearHistoryFilters = () => {
    setHistoryFilters(DEFAULT_HISTORY_FILTERS);
    setHistoryPage(1);
    setHistoryFeedback(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingSession) {
      return;
    }
    setDeleteError(null);
    setHistoryFeedback(null);
    try {
      await deleteMutation.mutateAsync(deletingSession.id);
      setDeletingSession(null);
      setHistoryFeedback("Focus session removed from history.");
    } catch (err) {
      setDeleteError(
        extractFocusErrorMessage(err, "Unable to delete focus session."),
      );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div
        className={cn(
          "flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between transition-opacity duration-300",
          zenMode && "opacity-30 hover:opacity-100",
        )}
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
            Focus Timer
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Server-synchronized Pomodoro, break, and custom focus intervals.
          </p>
        </div>
      </div>

      {/* 2-Column Studio Grid: Timer + Live Interruption Capture */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {activeFocusQuery.isLoading ? (
            <section aria-label="Loading focus timer">
              <Card padding="lg" className="flex flex-col items-center py-12 text-center">
                <Skeleton className="h-44 w-44 rounded-full" />
                <p className="mt-5 text-sm text-ink-secondary">
                  Loading focus timer state...
                </p>
              </Card>
            </section>
          ) : activeFocusQuery.isError ? (
            <FeedbackBanner
              tone="error"
              message={
                activeFocusQuery.error instanceof ApiError
                  ? activeFocusQuery.error.message
                  : "Unable to load your focus timer state."
              }
              onRetry={() => {
                void activeFocusQuery.refetch();
              }}
            />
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

        <div className="lg:col-span-5">
          <DistractionLogger
            targetSession={
              activeFocusQuery.data ??
              lastCompletedSession ??
              historyQuery.data?.items[0] ??
              null
            }
          />
        </div>
      </div>

      {historyFeedback ? (
        <FeedbackBanner
          tone="success"
          message={historyFeedback}
          onDismiss={() => setHistoryFeedback(null)}
        />
      ) : null}

      <div
        className={cn(
          "transition-opacity duration-300",
          zenMode && "opacity-25 hover:opacity-100 focus-within:opacity-100",
        )}
      >
        <FocusHistoryList
          sessions={historyQuery.data?.items ?? []}
          total={historyQuery.data?.total ?? 0}
          page={historyPage}
          totalPages={totalHistoryPages}
          filters={historyFilters}
          isLoading={historyQuery.isLoading}
          isFetching={historyQuery.isFetching}
          isError={historyQuery.isError}
          errorMessage={
            historyQuery.error instanceof ApiError ? historyQuery.error.message : null
          }
          onFilterChange={handleHistoryFilterChange}
          onClearFilters={handleClearHistoryFilters}
          onRetry={() => {
            void historyQuery.refetch();
          }}
          onDelete={(session) => {
            setDeleteError(null);
            setDeletingSession(session);
          }}
          onPageChange={setHistoryPage}
        />
      </div>

      <DeleteSessionDialog
        session={deletingSession}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        onCancel={() => {
          if (!deleteMutation.isPending) {
            setDeletingSession(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
    </div>
  );
}

export function FocusPage() {
  return (
    <AppLayout>
      <FocusStudioContent />
    </AppLayout>
  );
}
