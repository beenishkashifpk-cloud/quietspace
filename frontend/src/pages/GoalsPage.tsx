import { useEffect, useState } from "react";
import { DeleteGoalDialog } from "../components/goals/DeleteGoalDialog";
import { GoalCard } from "../components/goals/GoalCard";
import { GoalFormModal } from "../components/goals/GoalFormModal";
import { ChevronDownIcon, CloseIcon, PlusIcon } from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FeedbackBanner,
  SkeletonCard,
} from "../components/ui";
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
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
              Goals
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Track daily, weekly, and monthly focus targets backed by real activity.
            </p>
          </div>
          <Button
            variant="primary"
            leftIcon={<PlusIcon className="h-4 w-4" />}
            onClick={() => {
              setEditingGoal(null);
              setIsModalOpen(true);
            }}
          >
            New Goal
          </Button>
        </div>

        <section aria-label="Filter goals">
          <Card
            padding="sm"
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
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
                  className="h-9 appearance-none rounded-xl border border-line bg-surface/80 py-1.5 pl-3 pr-8 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              </div>

              <div className="relative">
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
                  className="h-9 appearance-none rounded-xl border border-line bg-surface/80 py-1.5 pl-3 pr-8 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  <option value="all">All periods</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              </div>

              {hasActiveFilters ? (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<CloseIcon className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setStatusFilter("all");
                    setPeriodFilter("all");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              ) : null}
            </div>

            <Badge tone="neutral" size="md">
              {total} {total === 1 ? "goal" : "goals"}
            </Badge>
          </Card>
        </section>

        {feedback ? (
          <FeedbackBanner
            tone={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        ) : null}

        {goalsQuery.isLoading ? (
          <div aria-label="Loading goals" className="grid gap-4 sm:grid-cols-2">
            <SkeletonCard rows={3} />
            <SkeletonCard rows={3} />
          </div>
        ) : goalsQuery.isError ? (
          <FeedbackBanner
            tone="error"
            message={
              goalsQuery.error instanceof ApiError
                ? goalsQuery.error.message
                : "Unable to load goals."
            }
            onRetry={() => {
              void goalsQuery.refetch();
            }}
          />
        ) : goals.length === 0 ? (
          <EmptyState
            illustration={hasActiveFilters ? "search" : "goals"}
            title={
              hasActiveFilters
                ? "No goals match the selected filters."
                : "No goals set yet."
            }
            description={
              hasActiveFilters
                ? "Try clearing your filters or switching periods."
                : "Set a daily, weekly, or monthly focus target to track your consistency."
            }
            action={
              hasActiveFilters ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter("all");
                    setPeriodFilter("all");
                    setPage(1);
                  }}
                >
                  Reset filters
                </Button>
              ) : (
                <Button
                  variant="primary"
                  leftIcon={<PlusIcon className="h-4 w-4" />}
                  onClick={() => {
                    setEditingGoal(null);
                    setIsModalOpen(true);
                  }}
                >
                  Create your first goal
                </Button>
              )
            }
          />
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
              <div className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
                <p className="text-xs text-ink-muted tabular-nums">
                  Page {page} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1 || goalsQuery.isFetching}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= totalPages || goalsQuery.isFetching}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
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
