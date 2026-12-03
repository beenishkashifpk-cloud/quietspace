import { useEffect, useState } from "react";
import { DeleteGoalDialog } from "../components/goals/DeleteGoalDialog";
import { GoalCard } from "../components/goals/GoalCard";
import { GoalFormModal } from "../components/goals/GoalFormModal";
import { AppLayout } from "../components/layout/AppLayout";
import {
  useCreateGoalMutation,
  useDeleteGoalMutation,
  useGoalsQuery,
  useUpdateGoalMutation,
} from "../hooks/useGoals";
import { ApiError } from "../services/apiClient";
import type {
  Goal,
  GoalCreatePayload,
  GoalListParams,
  GoalPeriodType,
  GoalStatus,
  GoalUpdatePayload,
} from "../types/goal";

const GOALS_PAGE_SIZE = 12;

export function GoalsPage() {
  const [statusFilter, setStatusFilter] = useState<GoalStatus | "all">("all");
  const [periodFilter, setPeriodFilter] = useState<GoalPeriodType | "all">("all");
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const queryParams: GoalListParams = {
    status: statusFilter === "all" ? undefined : statusFilter,
    period_type: periodFilter === "all" ? undefined : periodFilter,
    page,
    page_size: GOALS_PAGE_SIZE,
  };

  const goalsQuery = useGoalsQuery(queryParams);
  const createMutation = useCreateGoalMutation();
  const updateMutation = useUpdateGoalMutation();
  const deleteMutation = useDeleteGoalMutation();

  const totalPages = goalsQuery.data?.total_pages ?? 0;

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [totalPages, page]);

  const hasActiveFilters = statusFilter !== "all" || periodFilter !== "all";

  const handleCreateGoal = async (payload: GoalCreatePayload) => {
    await createMutation.mutateAsync(payload);
    setIsModalOpen(false);
    setPage(1);
    setFeedback({ type: "success", message: "Goal created." });
  };

  const handleEditGoal = async (goalId: string, payload: GoalUpdatePayload) => {
    await updateMutation.mutateAsync({ goalId, payload });
    setIsModalOpen(false);
    setEditingGoal(null);
    setFeedback({ type: "success", message: "Goal updated." });
  };

  const handleStatusChange = async (goal: Goal, nextStatus: GoalStatus) => {
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        goalId: goal.id,
        payload: { status: nextStatus },
      });
      setFeedback({
        type: "success",
        message:
          nextStatus === "archived"
            ? "Goal archived and progress frozen."
            : nextStatus === "completed"
              ? "Goal marked complete."
              : "Goal restored to active.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError ? err.message : "Unable to update goal status.",
      });
    }
  };

  const handleManualProgressUpdate = async (goal: Goal, nextValue: number) => {
    setFeedback(null);
    try {
      await updateMutation.mutateAsync({
        goalId: goal.id,
        payload: { current_value: nextValue },
      });
      setFeedback({ type: "success", message: "Manual goal progress updated." });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.message
            : "Unable to update goal progress.",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingGoal) {
      return;
    }
    setDeleteError(null);
    setFeedback(null);
    try {
      await deleteMutation.mutateAsync(deletingGoal.id);
      setDeletingGoal(null);
      setFeedback({ type: "success", message: "Goal deleted." });
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Unable to delete goal.",
      );
    }
  };

  const goals = goalsQuery.data?.items ?? [];
  const total = goalsQuery.data?.total ?? 0;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
              Goals
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Track daily, weekly, and monthly focus targets backed by real activity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-hover"
          >
            New Goal
          </button>
        </div>

        <section
          aria-label="Filter goals"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/10 bg-surface p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="goals-status-filter" className="sr-only">
              Filter by goal status
            </label>
            <select
              id="goals-status-filter"
              aria-label="Filter by goal status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as GoalStatus | "all");
                setPage(1);
              }}
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>

            <label htmlFor="goals-period-filter" className="sr-only">
              Filter by goal period
            </label>
            <select
              id="goals-period-filter"
              aria-label="Filter by goal period"
              value={periodFilter}
              onChange={(event) => {
                setPeriodFilter(event.target.value as GoalPeriodType | "all");
                setPage(1);
              }}
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="all">All periods</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setPeriodFilter("all");
                  setPage(1);
                }}
                className="rounded-lg border border-black/15 bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
              >
                Clear filters
              </button>
            ) : null}
          </div>

          <span className="text-xs text-ink-secondary">
            {total} {total === 1 ? "goal" : "goals"}
          </span>
        </section>

        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`rounded-lg border px-4 py-3 text-sm ${
              feedback.type === "error"
                ? "border-status-error/30 bg-status-error/10 text-status-error"
                : "border-status-success/30 bg-status-success/10 text-status-success"
            }`}
          >
            {feedback.message}
          </div>
        ) : null}

        {goalsQuery.isLoading ? (
          <div aria-label="Loading goals" className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-48 animate-pulse rounded-xl border border-black/10 bg-surface"
              />
            ))}
          </div>
        ) : goalsQuery.isError ? (
          <section className="rounded-xl border border-status-error/25 bg-status-error/10 p-6">
            <p className="text-sm font-medium text-status-error">
              {goalsQuery.error instanceof ApiError
                ? goalsQuery.error.message
                : "Unable to load goals."}
            </p>
            <button
              type="button"
              onClick={() => {
                void goalsQuery.refetch();
              }}
              className="mt-3 rounded-lg border border-black/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
            >
              Retry
            </button>
          </section>
        ) : goals.length === 0 ? (
          <section className="rounded-xl border border-black/10 bg-surface p-10 text-center shadow-sm">
            <p className="text-sm font-medium text-ink-primary">
              {hasActiveFilters
                ? "No goals match the selected filters."
                : "No goals set yet."}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              {hasActiveFilters
                ? "Try clearing your filters or switching periods."
                : "Set a daily, weekly, or monthly focus target to track your consistency."}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setPeriodFilter("all");
                  setPage(1);
                }}
                className="mt-4 rounded-lg border border-black/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas"
              >
                Reset filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingGoal(null);
                  setIsModalOpen(true);
                }}
                className="mt-4 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover"
              >
                Create your first goal
              </button>
            )}
          </section>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  isUpdating={updateMutation.isPending}
                  onEdit={(item) => {
                    setEditingGoal(item);
                    setIsModalOpen(true);
                  }}
                  onDelete={(item) => {
                    setDeleteError(null);
                    setDeletingGoal(item);
                  }}
                  onStatusChange={handleStatusChange}
                  onManualProgressUpdate={handleManualProgressUpdate}
                />
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-black/10 pt-4">
                <p className="text-xs text-ink-secondary">
                  Page {page} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || goalsQuery.isFetching}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages || goalsQuery.isFetching}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}

        <GoalFormModal
          isOpen={isModalOpen}
          editingGoal={editingGoal}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          onClose={() => {
            if (!createMutation.isPending && !updateMutation.isPending) {
              setIsModalOpen(false);
              setEditingGoal(null);
            }
          }}
          onCreateSubmit={handleCreateGoal}
          onEditSubmit={handleEditGoal}
        />

        <DeleteGoalDialog
          goal={deletingGoal}
          isDeleting={deleteMutation.isPending}
          errorMessage={deleteError}
          onCancel={() => {
            if (!deleteMutation.isPending) {
              setDeletingGoal(null);
              setDeleteError(null);
            }
          }}
          onConfirm={() => {
            void handleConfirmDelete();
          }}
        />
      </div>
    </AppLayout>
  );
}
