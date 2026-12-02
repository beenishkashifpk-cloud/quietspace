import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { AuthErrorState } from "../common/AuthErrorState";

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, isAuthError, authErrorMessage, isRefetching, retryAuth } =
    useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div role="status" className="text-sm text-ink-secondary">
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
