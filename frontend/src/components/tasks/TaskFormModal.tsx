import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  taskFormSchema,
  type TaskFormValues,
} from "../../schemas/taskSchemas";
import type { Task } from "../../types/task";
import {
  localInputToUtcIso,
  utcIsoToLocalInput,
} from "../../utils/dateTime";
import {
  Button,
  FeedbackBanner,
  FieldError,
  Input,
  Modal,
  Select,
  Textarea,
  cn,
} from "../ui";

interface TaskFormModalProps {
  isOpen: boolean;
  initialTask: Task | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: {
    title: string;
    description: string | null;
    priority: TaskFormValues["priority"];
    status: TaskFormValues["status"];
    due_date: string | null;
  }) => Promise<void>;
}

export function TaskFormModal({
  isOpen,
  initialTask,
  isSubmitting,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const isEditing = initialTask !== null;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: "",
      description: "",
      priority: "medium",
      status: "pending",
      dueDateLocal: "",
    },
  });

  const dueDateValue = watch("dueDateLocal");

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setServerError(null);
    if (initialTask) {
      reset({
        title: initialTask.title,
        description: initialTask.description ?? "",
        priority: initialTask.priority,
        status: initialTask.status,
        dueDateLocal: utcIsoToLocalInput(initialTask.due_date),
      });
    } else {
      reset({
        title: "",
        description: "",
        priority: "medium",
        status: "pending",
        dueDateLocal: "",
      });
    }
  }, [isOpen, initialTask, reset]);

  if (!isOpen) {
    return null;
  }

  const handleFormSubmit = async (values: TaskFormValues) => {
    setServerError(null);
    let dueDateUtc: string | null = null;
    try {
      dueDateUtc = localInputToUtcIso(values.dueDateLocal);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Invalid due date and time.",
      );
      return;
    }

    const trimmedDescription = values.description.trim();

    try {
      await onSubmit({
        title: values.title.trim(),
        description: trimmedDescription ? trimmedDescription : null,
        priority: values.priority,
        status: values.status,
        due_date: dueDateUtc,
      });
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : "Unable to save task. Please try again.",
      );
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      busy={isSubmitting}
      title={isEditing ? "Edit task" : "Create task"}
      description={
        isEditing
          ? "Update priority, deadline, or execution status."
          : "Add a focused deliverable with an optional local deadline."
      }
    >
      {serverError ? (
        <FeedbackBanner tone="error" message={serverError} className="mb-4" />
      ) : null}

      <form
        onSubmit={handleSubmit(handleFormSubmit)}
        noValidate
        className="space-y-4"
      >
        <Input
          id="task-title"
          label="Title"
          type="text"
          maxLength={200}
          placeholder="e.g., Complete database normalization notes"
          error={errors.title?.message}
          {...register("title")}
        />

        <Textarea
          id="task-description"
          label="Description (optional)"
          rows={3}
          maxLength={2000}
          placeholder="Add helpful context or subtasks..."
          error={errors.description?.message}
          {...register("description")}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            id="task-priority"
            label="Priority"
            {...register("priority")}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>

          <Select
            id="task-status"
            label="Status"
            {...register("status")}
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="task-due-date"
              className="block text-xs font-medium text-ink-secondary"
            >
              Due date &amp; time{" "}
              <span className="font-normal text-ink-muted">(optional)</span>
            </label>
            {dueDateValue ? (
              <button
                type="button"
                onClick={() =>
                  setValue("dueDateLocal", "", { shouldValidate: true })
                }
                className="text-xs font-semibold text-accent-ink hover:underline"
              >
                Clear due date
              </button>
            ) : null}
          </div>
          <input
            id="task-due-date"
            type="datetime-local"
            {...register("dueDateLocal")}
            aria-invalid={Boolean(errors.dueDateLocal)}
            className={cn(
              "h-10 w-full rounded-xl border bg-surface px-3.5 py-2 text-sm text-ink-primary transition-colors focus:outline-none focus:ring-2",
              errors.dueDateLocal
                ? "border-status-danger focus:border-status-danger focus:ring-status-danger/20"
                : "border-line hover:border-line-strong focus:border-accent focus:ring-accent/20",
            )}
          />
          <FieldError message={errors.dueDateLocal?.message} />
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-line pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isSubmitting}>
            {isSubmitting
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : "Create task"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
