import { Link } from "react-router-dom";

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
        className="w-full max-w-md rounded-2xl border border-status-error/30 bg-surface p-8 shadow-sm"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-status-error">
          Session Check Unavailable
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">
          Could not verify authentication status
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{message}</p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetrying}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-60"
          >
            {isRetrying ? "Retrying..." : "Retry"}
          </button>
          <Link
            to="/"
            className="rounded-lg border border-black/15 px-4 py-2 text-sm font-medium text-ink-primary transition hover:bg-canvas"
          >
            Back to Status
          </Link>
        </div>
      </div>
    </div>
  );
}
