import { useEffect, useId, type ReactNode } from "react";
import { CloseIcon } from "../icons/Icons";
import { Button, type ButtonVariant } from "./Button";
import { cn } from "./cn";

export interface ModalProps {
  open?: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  busy?: boolean;
  closeOnBackdrop?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

const SIZE_CLASSES = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-xl",
};

export function Modal({
  open = true,
  onClose,
  title,
  description,
  size = "md",
  busy = false,
  closeOnBackdrop = true,
  children,
  footer,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }
    const previousActive = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (previousActive && typeof previousActive.focus === "function") {
        previousActive.focus();
      }
    };
  }, [open, busy, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-6 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget && closeOnBackdrop && !busy) {
          onClose();
        }
      }}
    >
      <div
        className={cn(
          "w-full rounded-2xl border border-line bg-surface p-6 shadow-modal animate-scale-in max-h-[90vh] overflow-y-auto",
          SIZE_CLASSES[size],
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id={titleId}
              className="text-lg font-semibold tracking-[-0.015em] text-ink-primary"
            >
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-ink-secondary">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary disabled:opacity-50"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">{children}</div>

        {footer ? (
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface ConfirmationDialogProps {
  open?: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: Extract<ButtonVariant, "danger" | "primary">;
  busy?: boolean;
  error?: string | null;
  presentation?: "modal" | "inline";
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmationDialog({
  open = true,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "danger",
  busy = false,
  error = null,
  presentation = "modal",
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open || presentation !== "modal") {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, presentation, busy, onCancel]);

  if (!open) {
    return null;
  }

  const content = (
    <div
      className={cn(
        "w-full rounded-2xl border p-5 sm:p-6",
        presentation === "modal"
          ? "max-w-md border-line bg-surface shadow-modal animate-scale-in"
          : "border-status-warning/35 bg-status-warning-bg/70 animate-fade-in",
      )}
    >
      <h2
        id={titleId}
        className={cn(
          "font-semibold text-ink-primary",
          presentation === "modal" ? "text-lg" : "text-sm",
        )}
      >
        {title}
      </h2>
      <div
        id={descriptionId}
        className={cn(
          "mt-2 leading-relaxed text-ink-secondary",
          presentation === "modal" ? "text-sm" : "text-xs sm:text-sm",
        )}
      >
        {description}
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-status-danger/30 bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
        <Button
          variant="secondary"
          size={presentation === "inline" ? "sm" : "md"}
          disabled={busy}
          onClick={onCancel}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={confirmVariant}
          size={presentation === "inline" ? "sm" : "md"}
          loading={busy}
          onClick={() => void onConfirm()}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );

  if (presentation === "inline") {
    return (
      <div
        role="alertdialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 backdrop-blur-[2px] animate-fade-in"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onCancel();
        }
      }}
    >
      {content}
    </div>
  );
}
