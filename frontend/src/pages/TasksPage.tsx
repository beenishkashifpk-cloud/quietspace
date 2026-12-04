import { useEffect, useState } from "react";
import { PlusIcon } from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import { DeleteTaskDialog } from "../components/tasks/DeleteTaskDialog";
import {
  TaskFiltersBar,
  type TaskFilterState,
} from "../components/tasks/TaskFiltersBar";
import { TaskFormModal } from "../components/tasks/TaskFormModal";
import { TaskList } from "../components/tasks/TaskList";
import { Button, FeedbackBanner } from "../components/ui";
import {
  useCreateTaskMutation,
  useDebouncedValue,
  useDeleteTaskMutation,
  useTasksQuery,
  useUpdateTaskMutation,
} from "../hooks/useTasks";
import { ApiError } from "../services/apiClient";
import type { Task, TaskListParams } from "../types/task";

const DEFAULT_FILTERS: TaskFilterState = {
  search: "",
  status: "all",
  priority: "all",
  overdueOnly: false,
  sortBy: "created_at",
  sortOrder: "desc",
};

const PAGE_SIZE = 10;

export function TasksPage() {
  const [filters, setFilters] = useState<TaskFilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const debouncedSearch = useDebouncedValue(filters.search, 300);

  const queryParams: TaskListParams = {
    status: filters.status === "all" ? undefined : filters.status,
    priority: filters.priority === "all" ? undefined : filters.priority,
    overdue: filters.overdueOnly ? true : undefined,
    search: debouncedSearch.trim() || undefined,
    sort_by: filters.sortBy,
    sort_order: filters.sortOrder,
    page,
    page_size: PAGE_SIZE,
  };

  const tasksQuery = useTasksQuery(queryParams);
  const createMutation = useCreateTaskMutation();
  const updateMutation = useUpdateTaskMutation();
  const deleteMutation = useDeleteTaskMutation();

  const totalPages = tasksQuery.data?.total_pages ?? 0;

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [totalPages, page]);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.status !== "all" ||
    filters.priority !== "all" ||
    filters.overdueOnly;

  const handleFilterChange = (patch: Partial<TaskFilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const handleClearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const handleOpenCreate = () => {
    setEditingTask(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (task: Task) => {
    setEditingTask(task);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (payload: {
    title: string;
    description: string | null;
    priority: Task["priority"];
    status: Task["status"];
    due_date: string | null;
  }) => {
    if (editingTask) {
      await updateMutation.mutateAsync({
        taskId: editingTask.id,
        payload,
      });
      setIsFormOpen(false);
      setEditingTask(null);
      setFeedback({ type: "success", message: "Task updated." });
    } else {
      await createMutation.mutateAsync(payload);
      setIsFormOpen(false);
      setPage(1);
      setFeedback({ type: "success", message: "Task created." });
    }
  };

  const handleToggleComplete = async (task: Task) => {
    setFeedback(null);
    setTogglingTaskId(task.id);
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    try {
      await updateMutation.mutateAsync({
        taskId: task.id,
        payload: { status: nextStatus },
      });
      setFeedback({
        type: "success",
        message:
          nextStatus === "completed"
            ? "Task marked as completed."
            : "Task reopened as pending.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof ApiError
            ? err.message
            : "Unable to update task status.",
      });
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(deletingTask.id);
      setDeletingTask(null);
      setFeedback({ type: "success", message: "Task deleted." });
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : "Unable to delete task. Please try again.",
      );
    }
  };

  const queryErrorMessage =
    tasksQuery.error instanceof ApiError
      ? tasksQuery.error.message
      : tasksQuery.error instanceof Error
        ? "Unable to reach the server to load tasks."
        : null;

  return (
    <AppLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
              Tasks
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Organize priorities, track due dates, and keep your daily work clear.
            </p>
          </div>

          <Button
            variant="primary"
            leftIcon={<PlusIcon className="h-4 w-4" />}
            onClick={handleOpenCreate}
          >
            + New Task
          </Button>
        </div>

        {feedback ? (
          <FeedbackBanner
            tone={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        ) : null}

        <TaskFiltersBar
          filters={filters}
          hasActiveFilters={hasActiveFilters}
          onChange={handleFilterChange}
          onClear={handleClearFilters}
        />

        <TaskList
          tasks={tasksQuery.data?.items ?? []}
          total={tasksQuery.data?.total ?? 0}
          page={page}
          totalPages={totalPages}
          isLoading={tasksQuery.isLoading}
          isFetching={tasksQuery.isFetching}
          isError={tasksQuery.isError}
          errorMessage={queryErrorMessage}
          hasActiveFilters={hasActiveFilters}
          togglingTaskId={togglingTaskId}
          onRetry={() => void tasksQuery.refetch()}
          onClearFilters={handleClearFilters}
          onCreateClick={handleOpenCreate}
          onEdit={handleOpenEdit}
          onDelete={(task) => {
            setDeleteError(null);
            setDeletingTask(task);
          }}
          onToggleComplete={(task) => void handleToggleComplete(task)}
          onPageChange={setPage}
        />
      </div>

      <TaskFormModal
        isOpen={isFormOpen}
        initialTask={editingTask}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <DeleteTaskDialog
        task={deletingTask}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        onCancel={() => {
          setDeleteError(null);
          setDeletingTask(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AppLayout>
  );
}
