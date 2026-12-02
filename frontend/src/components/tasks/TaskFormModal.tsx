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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="w-full max-w-lg rounded-2xl border border-black/10 bg-surface p-6 shadow-xl sm:p-7"
      >
        <div className="flex items-center justify-between">
          <h2 id="task-modal-title" className="text-lg font-semibold tracking-tight">
            {isEditing ? "Edit task" : "Create task"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-sm text-ink-secondary hover:bg-canvas hover:text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            ✕
          </button>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-status-error/30 bg-status-error/5 px-4 py-3 text-sm text-status-error"
          >
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          noValidate
          className="mt-5 space-y-4"
        >
          <div>
            <label htmlFor="task-title" className="block text-sm font-medium">
              Title
            </label>
            <input
              id="task-title"
              type="text"
              maxLength={200}
              {...register("title")}
              aria-invalid={Boolean(errors.title)}
              placeholder="e.g., Complete database normalization notes"
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {errors.title && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.title.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="task-description" className="block text-sm font-medium">
              Description <span className="font-normal text-ink-secondary">(optional)</span>
            </label>
            <textarea
              id="task-description"
              rows={3}
              maxLength={2000}
              {...register("description")}
              aria-invalid={Boolean(errors.description)}
              placeholder="Add helpful context or subtasks..."
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium">
                Priority
              </label>
              <select
                id="task-priority"
                {...register("priority")}
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="block text-sm font-medium">
                Status
              </label>
              <select
                id="task-status"
                {...register("status")}
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="task-due-date" className="block text-sm font-medium">
                Due date & time <span className="font-normal text-ink-secondary">(optional)</span>
              </label>
              {dueDateValue && (
                <button
                  type="button"
                  onClick={() =>
                    setValue("dueDateLocal", "", { shouldValidate: true })
                  }
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Clear due date
                </button>
              )}
            </div>
            <input
              id="task-due-date"
              type="datetime-local"
              {...register("dueDateLocal")}
              aria-invalid={Boolean(errors.dueDateLocal)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {errors.dueDateLocal && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.dueDateLocal.message}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-black/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary transition hover:bg-canvas disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-60"
            >
              {isSubmitting
                ? "Saving..."
                : isEditing
                  ? "Save changes"
                  : "Create task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
