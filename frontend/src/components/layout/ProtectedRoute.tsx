import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { AuthErrorState } from "../common/AuthErrorState";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, isAuthError, authErrorMessage, isRefetching, retryAuth } =
    useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div
          role="status"
          className="w-full max-w-md animate-pulse rounded-2xl border border-black/10 bg-surface p-8"
        >
          <div className="h-4 w-32 rounded bg-black/10" />
          <div className="mt-4 h-8 w-full rounded bg-black/5" />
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
