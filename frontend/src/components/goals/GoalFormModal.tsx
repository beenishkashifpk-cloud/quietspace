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
import {
  Button,
  FeedbackBanner,
  Input,
  Modal,
  Select,
  Textarea,
} from "../ui";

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
    <Modal
      open={isOpen}
      onClose={onClose}
      busy={isSubmitting}
      title={editingGoal ? "Edit goal" : "Create goal"}
      description={
        editingGoal
          ? "Adjust target thresholds, timeframe, or goal status."
          : "Set a focus, task completion, or manual milestone."
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError ? <FeedbackBanner tone="error" message={serverError} /> : null}

        <Input
          id="goal-title"
          label="Title"
          type="text"
          placeholder="e.g., Weekly Deep Work Sprint"
          error={errors.title?.message}
          {...register("title")}
        />

        <Textarea
          id="goal-description"
          label="Description (optional)"
          rows={2}
          placeholder="Context or milestone criteria..."
          error={errors.description?.message}
          {...register("description")}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            id="goal-period"
            label="Period"
            disabled={Boolean(editingGoal)}
            {...register("period_type")}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>

          <Select
            id="goal-metric"
            label="Metric"
            disabled={Boolean(editingGoal)}
            {...register("metric_type")}
          >
            <option value="focus_minutes">Focus Minutes</option>
            <option value="tasks_completed">Tasks Completed</option>
            <option value="manual">Manual Target</option>
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            id="goal-target"
            label="Target value"
            type="number"
            min={1}
            max={100000}
            error={errors.target_value?.message}
            {...register("target_value", { valueAsNumber: true })}
          />

          {selectedMetric === "manual" ? (
            <Input
              id="goal-current"
              label="Current manual progress"
              type="number"
              min={0}
              max={1000000}
              error={errors.current_value?.message}
              {...register("current_value", { valueAsNumber: true })}
            />
          ) : editingGoal ? (
            <Select
              id="goal-status"
              label="Status"
              {...register("status")}
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </Select>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            id="goal-start-date"
            label="Start date (optional)"
            type="date"
            {...register("start_date")}
          />

          <Input
            id="goal-end-date"
            label="End date (optional)"
            type="date"
            error={errors.end_date?.message}
            {...register("end_date")}
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting}>
            {isSubmitting
              ? "Saving..."
              : editingGoal
                ? "Save changes"
                : "Create goal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
