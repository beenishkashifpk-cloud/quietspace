import { useQuery } from "@tanstack/react-query";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { GuestOnlyRoute } from "./components/layout/GuestOnlyRoute";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AccountShellPage } from "./pages/AccountShellPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CalendarPage } from "./pages/CalendarPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FocusPage } from "./pages/FocusPage";
import { GoalsPage } from "./pages/GoalsPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TasksPage } from "./pages/TasksPage";
import { fetchHealth, HealthCheckError } from "./services/healthService";

function FoundationStatusPage() {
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
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-white"
            >
              Q
            </span>
            <span className="text-lg font-semibold tracking-tight">QuietSpace</span>
          </div>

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
            Slice 1 · Authentication Ready
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Design your time. Protect your focus. Achieve more.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
            QuietSpace core workspace foundation with server-managed sessions and
            PostgreSQL connectivity. Sign in or create an account to access your
            protected session view.
          </p>

          <div className="mt-8 rounded-xl border border-black/10 bg-canvas p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">Backend & Database Status</h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Probes <code className="rounded bg-surface px-1.5 py-0.5">/api/v1/health</code>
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

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<FoundationStatusPage />} />
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnlyRoute>
                <RegisterPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountShellPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks"
            element={
              <ProtectedRoute>
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/focus"
            element={
              <ProtectedRoute>
                <FocusPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/goals"
            element={
              <ProtectedRoute>
                <GoalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/calendar"
            element={
              <ProtectedRoute>
                <CalendarPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<FoundationStatusPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
