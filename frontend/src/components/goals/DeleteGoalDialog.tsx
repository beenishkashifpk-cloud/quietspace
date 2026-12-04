import type { Goal } from "../../types/goal";
import { Button, FeedbackBanner, Modal } from "../ui";

interface DeleteGoalDialogProps {
  goal: Goal | null;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteGoalDialog({
  goal,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteGoalDialogProps) {
  if (!goal) {
    return null;
  }

  return (
    <Modal
      open={Boolean(goal)}
      onClose={onCancel}
      busy={isDeleting}
      size="sm"
      title="Delete goal?"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={isDeleting} onClick={onConfirm}>
            {isDeleting ? "Deleting..." : "Delete goal"}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Are you sure you want to delete{" "}
        <span className="font-semibold text-ink-primary">
          &ldquo;{goal.title}&rdquo;
        </span>
        ? This action cannot be undone.
      </p>

      {errorMessage ? (
        <FeedbackBanner tone="error" message={errorMessage} className="mt-4" />
      ) : null}
    </Modal>
  );
}
