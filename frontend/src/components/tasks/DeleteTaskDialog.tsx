import type { Task } from "../../types/task";
import { Button, FeedbackBanner, Modal } from "../ui";

interface DeleteTaskDialogProps {
  task: Task | null;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteTaskDialog({
  task,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteTaskDialogProps) {
  if (!task) {
    return null;
  }

  return (
    <Modal
      open={Boolean(task)}
      onClose={onCancel}
      busy={isDeleting}
      size="sm"
      title="Delete task?"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={isDeleting} onClick={onConfirm}>
            {isDeleting ? "Deleting..." : "Delete task"}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Are you sure you want to permanently delete{" "}
        <span className="font-semibold text-ink-primary">
          &ldquo;{task.title}&rdquo;
        </span>
        ? This action cannot be undone.
      </p>

      {errorMessage ? (
        <FeedbackBanner tone="error" message={errorMessage} className="mt-4" />
      ) : null}
    </Modal>
  );
}
