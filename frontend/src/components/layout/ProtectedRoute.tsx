import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { AuthErrorState } from "../common/AuthErrorState";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const {
    isAuthenticated,
    isLoading,
    isAuthError,
    authErrorMessage,
    isRefetching,
    retryAuth,
  } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink-primary">
        <div
          role="status"
          className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 shadow-card"
        >
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 animate-pulse rounded-xl bg-accent/20" />
            <div className="h-4 w-36 animate-pulse rounded bg-subtle" />
          </div>
          <div className="mt-5 space-y-2.5">
            <div className="h-3 w-full animate-pulse rounded bg-subtle" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-subtle" />
          </div>
          <span className="sr-only">Verifying session...</span>
        </div>
      </div>
    );
  }

  if (isAuthError) {
    return (
      <AuthErrorState
        message={
          authErrorMessage ??
          "Unable to verify your session right now. Please try again."
        }
        isRetrying={isRefetching}
        onRetry={() => void retryAuth()}
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
