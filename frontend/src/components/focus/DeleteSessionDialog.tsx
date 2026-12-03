import { useEffect } from "react";
import type { FocusSession } from "../../types/focus";
import { formatDurationLabel } from "../../utils/focusTime";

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
  useEffect(() => {
    if (!session) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [session, isDeleting, onCancel]);

  if (!session) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-session-title"
        className="w-full max-w-md rounded-2xl border border-black/10 bg-surface p-6 shadow-xl"
      >
        <h2 id="delete-session-title" className="text-lg font-semibold tracking-tight">
          Delete focus session?
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          Are you sure you want to permanently remove this{" "}
          <span className="font-medium text-ink-primary">
            {SESSION_TYPE_LABELS[session.session_type]}
          </span>{" "}
          ({formatDurationLabel(session.actual_duration)} recorded)? This action
          cannot be undone.
        </p>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-status-error/30 bg-status-error/5 px-4 py-3 text-sm text-status-error"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary transition hover:bg-canvas disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-lg bg-status-error px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-status-error focus:ring-offset-2 disabled:opacity-60"
          >
            {isDeleting ? "Deleting..." : "Delete session"}
          </button>
        </div>
      </div>
    </div>
  );
}
