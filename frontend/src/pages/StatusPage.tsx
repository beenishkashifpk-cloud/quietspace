import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { fetchHealth, HealthCheckError } from "../services/healthService";

export function StatusPage() {
  useDocumentMeta({
    title: "System Status — QuietSpace",
    description: "Live API and PostgreSQL database connectivity status for QuietSpace.",
  });

  const { isAuthenticated, user } = useAuth();
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["system-health"],
    queryFn: fetchHealth,
    retry: false,
  });

  const isDatabaseUnavailable =
    error instanceof HealthCheckError && error.payload?.database === "unavailable";

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <header className="border-b border-black/10 bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-white"
            >
              Q
            </span>
            <span className="text-lg font-semibold tracking-tight">QuietSpace</span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link
                  to="/tasks"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-primary transition hover:bg-canvas"
                >
                  Tasks
                </Link>
                <Link
                  to="/app"
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
                >
                  Open Workspace ({user?.name})
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink-primary transition hover:bg-canvas"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
                >
                  Get Started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <section className="rounded-2xl border border-black/10 bg-surface p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Infrastructure Probe
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            QuietSpace System Health
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
            Live verification of the FastAPI backend service and PostgreSQL database
            connection.
          </p>

          <div className="mt-8 rounded-xl border border-black/10 bg-canvas p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">Backend &amp; Database Status</h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Probes{" "}
                  <code className="rounded bg-surface px-1.5 py-0.5">
                    /api/v1/health
                  </code>
                </p>
              </div>

              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-60"
              >
                {isFetching ? "Checking..." : "Recheck Status"}
              </button>
            </div>

            <div className="mt-4" aria-live="polite">
              {isLoading ? (
                <div className="h-12 animate-pulse rounded-lg bg-black/5" role="status">
                  <span className="sr-only">Checking backend health...</span>
                </div>
              ) : isError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-status-error/30 bg-surface p-4 text-sm"
                >
                  <span className="inline-flex items-center gap-2 font-medium text-status-error">
                    {isDatabaseUnavailable
                      ? "Backend reachable · PostgreSQL unavailable"
                      : "Backend API unreachable"}
                  </span>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {isDatabaseUnavailable
                      ? "FastAPI responded with HTTP 503 because PostgreSQL is not connected yet."
                      : "Start the FastAPI server on port 8000 to verify live API connectivity."}
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-status-success/30 bg-surface p-4 text-sm">
                  <span className="font-medium text-status-success">
                    API Status: {data?.status} · Database: {data?.database}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
