import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { type GoalFormValues, goalFormSchema } from "../../schemas/goalSchemas";
import { ApiError } from "../../services/apiClient";
import type {
  Goal,
  GoalCreatePayload,
  GoalUpdatePayload,
} from "../../types/goal";

interface GoalFormModalProps {
  isOpen: boolean;
  editingGoal: Goal | null;
  isSubmitting: boolean;
  onClose: () => void;
  onCreateSubmit: (payload: GoalCreatePayload) => Promise<void>;
  onEditSubmit: (goalId: string, payload: GoalUpdatePayload) => Promise<void>;
}

export function GoalFormModal({
  isOpen,
  editingGoal,
  isSubmitting,
  onClose,
  onCreateSubmit,
  onEditSubmit,
}: GoalFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      title: "",
      description: "",
      period_type: "weekly",
      metric_type: "focus_minutes",
      target_value: 300,
      current_value: 0,
      start_date: "",
      end_date: "",
      status: "active",
    },
  });

  const selectedMetric = watch("metric_type");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setServerError(null);
    if (editingGoal) {
      reset({
        title: editingGoal.title,
        description: editingGoal.description ?? "",
        period_type: editingGoal.period_type,
        metric_type: editingGoal.metric_type,
        target_value: editingGoal.target_value,
        current_value: editingGoal.current_value,
        start_date: editingGoal.start_date,
        end_date: editingGoal.end_date,
        status: editingGoal.status,
      });
    } else {
      reset({
        title: "",
        description: "",
        period_type: "weekly",
        metric_type: "focus_minutes",
        target_value: 300,
        current_value: 0,
        start_date: "",
        end_date: "",
        status: "active",
      });
    }
  }, [isOpen, editingGoal, reset]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    const trimmedDesc = values.description.trim();
    try {
      if (editingGoal) {
        const updatePayload: GoalUpdatePayload = {
          title: values.title.trim(),
          description: trimmedDesc.length > 0 ? trimmedDesc : null,
          target_value: values.target_value,
          status: values.status,
          ...(editingGoal.metric_type === "manual"
            ? { current_value: values.current_value }
            : {}),
          ...(values.start_date.trim() ? { start_date: values.start_date } : {}),
          ...(values.end_date.trim() ? { end_date: values.end_date } : {}),
        };
        await onEditSubmit(editingGoal.id, updatePayload);
      } else {
        const createPayload: GoalCreatePayload = {
          title: values.title.trim(),
          description: trimmedDesc.length > 0 ? trimmedDesc : null,
          period_type: values.period_type,
          metric_type: values.metric_type,
          target_value: values.target_value,
          ...(values.metric_type === "manual"
            ? { current_value: values.current_value }
            : {}),
          ...(values.start_date.trim() ? { start_date: values.start_date } : {}),
          ...(values.end_date.trim() ? { end_date: values.end_date } : {}),
        };
        await onCreateSubmit(createPayload);
      }
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : "Unable to save goal. Please try again.",
      );
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-modal-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-black/10 bg-surface p-6 shadow-xl"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="goal-modal-title" className="text-lg font-semibold tracking-tight">
            {editingGoal ? "Edit goal" : "Create goal"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close goal modal"
            className="rounded-lg px-2 py-1 text-sm text-ink-secondary hover:bg-canvas hover:text-ink-primary"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
          {serverError ? (
            <div
              role="alert"
              className="rounded-lg border border-status-error/30 bg-status-error/5 px-4 py-3 text-sm text-status-error"
            >
              {serverError}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="goal-title"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Title
            </label>
            <input
              id="goal-title"
              type="text"
              {...register("title")}
              className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {errors.title ? (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.title.message}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="goal-description"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Description (optional)
            </label>
            <textarea
              id="goal-description"
              rows={2}
              {...register("description")}
              className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {errors.description ? (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.description.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="goal-period"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Period
              </label>
              <select
                id="goal-period"
                disabled={Boolean(editingGoal)}
                {...register("period_type")}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary disabled:bg-canvas disabled:text-ink-secondary"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="goal-metric"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Metric
              </label>
              <select
                id="goal-metric"
                disabled={Boolean(editingGoal)}
                {...register("metric_type")}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary disabled:bg-canvas disabled:text-ink-secondary"
              >
                <option value="focus_minutes">Focus Minutes</option>
                <option value="tasks_completed">Tasks Completed</option>
                <option value="manual">Manual Target</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="goal-target"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Target value
              </label>
              <input
                id="goal-target"
                type="number"
                min={1}
                max={100000}
                {...register("target_value", { valueAsNumber: true })}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {errors.target_value ? (
                <p role="alert" className="mt-1 text-xs text-status-error">
                  {errors.target_value.message}
                </p>
              ) : null}
            </div>

            {selectedMetric === "manual" ? (
              <div>
                <label
                  htmlFor="goal-current"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Current manual progress
                </label>
                <input
                  id="goal-current"
                  type="number"
                  min={0}
                  max={1000000}
                  {...register("current_value", { valueAsNumber: true })}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                {errors.current_value ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {errors.current_value.message}
                  </p>
                ) : null}
              </div>
            ) : editingGoal ? (
              <div>
                <label
                  htmlFor="goal-status"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Status
                </label>
                <select
                  id="goal-status"
                  {...register("status")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary"
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="goal-start-date"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Start date (optional)
              </label>
              <input
                id="goal-start-date"
                type="date"
                {...register("start_date")}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div>
              <label
                htmlFor="goal-end-date"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                End date (optional)
              </label>
              <input
                id="goal-end-date"
                type="date"
                {...register("end_date")}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {errors.end_date ? (
                <p role="alert" className="mt-1 text-xs text-status-error">
                  {errors.end_date.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary hover:bg-canvas disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:opacity-60"
            >
              {isSubmitting
                ? "Saving..."
                : editingGoal
                  ? "Save changes"
                  : "Create goal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
