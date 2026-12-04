import type { FocusSession } from "../../types/focus";
import { formatDurationLabel } from "../../utils/focusTime";
import { Button, FeedbackBanner, Modal } from "../ui";

interface DeleteSessionDialogProps {
  session: FocusSession | null;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

const SESSION_TYPE_LABELS: Record<FocusSession["session_type"], string> = {
  focus: "Focus Session",
  short_break: "Short Break",
  long_break: "Long Break",
};

export function DeleteSessionDialog({
  session,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteSessionDialogProps) {
  if (!session) {
    return null;
  }

  return (
    <Modal
      open={Boolean(session)}
      onClose={onCancel}
      busy={isDeleting}
      size="sm"
      title="Delete focus session?"
      footer={
        <>
          <Button variant="secondary" disabled={isDeleting} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" loading={isDeleting} onClick={onConfirm}>
            {isDeleting ? "Deleting..." : "Delete session"}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-secondary">
        Are you sure you want to permanently remove this{" "}
        <span className="font-semibold text-ink-primary">
          {SESSION_TYPE_LABELS[session.session_type]}
        </span>{" "}
        ({formatDurationLabel(session.actual_duration)} recorded)? This action cannot be
        undone.
      </p>

      {errorMessage ? (
        <FeedbackBanner tone="error" message={errorMessage} className="mt-4" />
      ) : null}
    </Modal>
  );
}
