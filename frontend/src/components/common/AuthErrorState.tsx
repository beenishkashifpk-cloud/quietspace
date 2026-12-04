import { Link } from "react-router-dom";
import { AlertCircleIcon } from "../icons/Icons";
import { Button } from "../ui/Button";

interface AuthErrorStateProps {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export function AuthErrorState({ message, isRetrying, onRetry }: AuthErrorStateProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6 py-12 text-ink-primary">
      <div
        role="alert"
        className="w-full max-w-md rounded-2xl border border-status-danger/30 bg-surface p-8 shadow-card"
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-status-danger-bg px-2.5 py-1 text-xs font-semibold text-status-danger">
          <AlertCircleIcon className="h-3.5 w-3.5" />
          <span>Session Check Unavailable</span>
        </div>

        <h1 className="mt-3 text-xl font-semibold tracking-tight text-ink-primary">
          Could not verify authentication status
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{message}</p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="primary" loading={isRetrying} onClick={onRetry}>
            {isRetrying ? "Retrying..." : "Retry"}
          </Button>
          <Link
            to="/status"
            className="inline-flex h-9 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink-primary transition-colors hover:bg-subtle"
          >
            Back to Status
          </Link>
        </div>
      </div>
    </div>
  );
}
