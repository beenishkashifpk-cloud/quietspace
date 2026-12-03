import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export function NotFoundPage() {
  useDocumentMeta({
    title: "Page Not Found — QuietSpace",
    noindex: true,
  });

  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center text-ink-primary">
      <div className="w-full max-w-md rounded-2xl border border-black/10 bg-surface p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          404 · Not Found
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          This page isn&apos;t in your workspace
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          The link you followed may have moved or the URL contains a typo.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={isAuthenticated ? "/app" : "/"}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-hover"
          >
            {isAuthenticated ? "Back to Workspace" : "Return Home"}
          </Link>
          <Link
            to="/status"
            className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary hover:bg-canvas"
          >
            System Status
          </Link>
        </div>
      </div>
    </div>
  );
}
