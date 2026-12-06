import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  SparkleCalmIcon,
} from "../components/icons/Icons";
import { PublicHeader } from "../components/layout/PublicHeader";
import { Badge, Button, Card } from "../components/ui";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { fetchHealth, HealthCheckError } from "../services/healthService";

export function StatusPage() {
  useDocumentMeta({
    title: "System Status — QuietSpace",
    description: "Live API and PostgreSQL database connectivity status for QuietSpace.",
  });

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["system-health"],
    queryFn: fetchHealth,
    retry: false,
  });

  const isDatabaseUnavailable =
    error instanceof HealthCheckError && error.payload?.database === "unavailable";

  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-transparent text-ink-primary">
      <PublicHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Card padding="lg" className="animate-slide-up">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge tone="accent" dot>
                Infrastructure Probe
              </Badge>
              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
                QuietSpace System Health
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
                Live operational telemetry for the FastAPI application service and
                PostgreSQL 16 database connection.
              </p>
            </div>

            <Button
              variant="secondary"
              loading={isFetching}
              onClick={() => void refetch()}
            >
              {isFetching ? "Checking..." : "Recheck Status"}
            </Button>
          </div>

          <div className="mt-8 rounded-2xl border border-line bg-subtle/60 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary">
                  Backend &amp; Database Status
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Live probe endpoint:{" "}
                  <code className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-primary">
                    GET /api/v1/health
                  </code>
                </p>
              </div>
              <SparkleCalmIcon className="h-4 w-4 text-ink-muted" />
            </div>

            <div className="mt-4" aria-live="polite">
              {isLoading ? (
                <div
                  className="flex h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4"
                  role="status"
                >
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-accent" />
                  <span className="text-sm text-ink-secondary">
                    Checking backend health...
                  </span>
                </div>
              ) : isError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-status-danger/30 bg-status-danger-bg p-4 text-sm"
                >
                  <div className="flex items-center gap-2 font-semibold text-status-danger">
                    <AlertCircleIcon className="h-4 w-4 shrink-0" />
                    <span>
                      {isDatabaseUnavailable
                        ? "Backend reachable · PostgreSQL unavailable"
                        : "Backend API unreachable"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-secondary">
                    {isDatabaseUnavailable
                      ? "FastAPI responded with HTTP 503 because PostgreSQL is not connected yet."
                      : "Start the FastAPI server on port 8000 to verify live API connectivity."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 rounded-xl border border-status-success/30 bg-status-success-bg p-4 text-sm">
                    <CheckCircleIcon className="h-4 w-4 shrink-0 text-status-success" />
                    <span className="font-semibold text-status-success">
                      API Status: {data?.status} · Database: {data?.database}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-line bg-surface px-4 py-3">
                      <p className="text-xs text-ink-muted">Application API</p>
                      <p className="mt-1 text-sm font-semibold capitalize text-ink-primary">
                        {data?.status ?? "ok"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-line bg-surface px-4 py-3">
                      <p className="text-xs text-ink-muted">PostgreSQL 16</p>
                      <p className="mt-1 text-sm font-semibold capitalize text-ink-primary">
                        {data?.database ?? "connected"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-xs text-ink-muted">
            <Link to="/" className="hover:text-ink-primary transition-colors">
              &larr; Return to QuietSpace home
            </Link>
            <span>Zero-cache live probe</span>
          </div>
        </Card>
      </main>
    </div>
  );
}
