import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { AuthErrorState } from "../common/AuthErrorState";

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const {
    isAuthenticated,
    isLoading,
    isAuthError,
    authErrorMessage,
    isRefetching,
    retryAuth,
  } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div
          role="status"
          className="inline-flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-5 py-3.5 text-sm text-ink-secondary shadow-card"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
          Checking session...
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

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
}
