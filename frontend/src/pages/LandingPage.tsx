import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

const FEATURES = [
  {
    title: "Server-Synchronized Focus Timer",
    description:
      "Run Pomodoro, short break, long break, or custom 1–240 minute sessions anchored to PostgreSQL timestamps so refreshes and tab switches never lose elapsed time.",
  },
  {
    title: "Structured Task & Calendar Planning",
    description:
      "Organize priorities, search and filter workloads, track server-stamped completions, and review deadlines across Day, Week, and Month views.",
  },
  {
    title: "Interruption & Distraction Logging",
    description:
      "Capture interruptions across eight real-world categories directly alongside an active or finished focus interval to pinpoint recurring blockers.",
  },
  {
    title: "Activity-Backed Goals & Intelligence",
    description:
      "Measure daily, weekly, and monthly focus targets computed straight from completed focus sessions and tasks in your IANA timezone—zero fabricated metrics.",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Choose your commitment",
    detail:
      "Queue high-priority tasks and set a daily or weekly focus target calibrated to your own schedule.",
  },
  {
    step: "02",
    title: "Enter an isolated focus block",
    detail:
      "Link a task to your timer, pause and resume accurately when needed, and log any interruptions that pull attention away.",
  },
  {
    step: "03",
    title: "Review real-data patterns",
    detail:
      "Inspect your most productive local hours, streak consistency, and distraction shares in the Focus Intelligence dashboard.",
  },
] as const;

const FAQS = [
  {
    q: "How does QuietSpace handle browser refreshes during a timer?",
    a: "Every focus session's start time, pause durations, and target duration live in PostgreSQL. Reloading the page recovers your exact remaining seconds—even completing expired sessions safely.",
  },
  {
    q: "How is my account and session secured?",
    a: "Passwords use Argon2id hashing and sessions rely on HttpOnly cookies paired with SHA-256 server tokens, strict Origin checks, and CSRF tokens rather than localStorage JWTs.",
  },
  {
    q: "What happens if I change my timezone or delete my account?",
    a: "Changing your IANA timezone in Settings immediately re-buckets Goals and Analytics to your local midnight boundaries. Account deletion removes all owned records inside one transaction.",
  },
] as const;

export function LandingPage() {
  useDocumentMeta({
    title: "QuietSpace — Calm Focus & Productivity Workspace",
    description:
      "Design your time. Protect your focus. Server-synchronized Pomodoro timer, task planner, distraction logger, and timezone-accurate analytics.",
    noindex: false,
  });

  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <header className="border-b border-black/10 bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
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

          <nav aria-label="Public navigation" className="flex flex-wrap items-center gap-3">
            <a
              href="#features"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition hover:text-ink-primary"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition hover:text-ink-primary"
            >
              How it works
            </a>
            <a
              href="#faq"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition hover:text-ink-primary"
            >
              FAQ
            </a>
            {isAuthenticated ? (
              <Link
                to="/app"
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover"
              >
                Open Workspace ({user?.name})
              </Link>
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
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover"
                >
                  Create free account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="landing-main" className="mx-auto max-w-5xl space-y-16 px-6 py-12 sm:py-16">
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <p className="inline-flex rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
              Calm Productivity &amp; Focus Management
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-ink-primary sm:text-5xl sm:leading-tight">
              Design your time. Protect your focus. Achieve more.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-ink-secondary">
              QuietSpace brings together server-synchronized focus timers, disciplined
              task scheduling, interruption logging, and activity-backed goals inside a
              distraction-free workspace built on real records.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="rounded-xl bg-accent px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover"
                >
                  Go to Your Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="rounded-xl bg-accent px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover"
                  >
                    Start Focusing Today
                  </Link>
                  <Link
                    to="/login"
                    className="rounded-xl border border-black/15 bg-surface px-5 py-3 text-sm font-medium text-ink-primary transition hover:bg-canvas"
                  >
                    Sign in to Workspace
                  </Link>
                </>
              )}
              <Link
                to="/status"
                className="rounded-xl px-3 py-3 text-sm font-medium text-ink-secondary transition hover:text-ink-primary"
              >
                System Status
              </Link>
            </div>
          </div>

          <div
            aria-label="Workspace preview"
            className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center justify-between border-b border-black/10 pb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Interface Preview
              </span>
              <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent">
                Focus Block
              </span>
            </div>

            <div className="my-6 rounded-xl border border-black/10 bg-canvas p-5 text-center">
              <p className="text-xs font-medium text-ink-secondary">
                Pomodoro Interval · Synchronized
              </p>
              <p className="mt-2 font-mono text-4xl font-semibold tracking-tight text-ink-primary">
                25:00
              </p>
              <p className="mt-2 text-xs text-ink-secondary">
                Linked Task &rarr; Write API Specification
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-black/10 bg-canvas px-3 py-2">
                <span className="font-medium text-ink-primary">
                  Task Queue &amp; Calendar
                </span>
                <span className="text-status-success font-medium">Timezone-aware</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-black/10 bg-canvas px-3 py-2">
                <span className="font-medium text-ink-primary">
                  Distraction Capture
                </span>
                <span className="text-ink-secondary">8 blocker categories</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-black/10 bg-canvas px-3 py-2">
                <span className="font-medium text-ink-primary">
                  Goal &amp; Focus Analytics
                </span>
                <span className="text-accent font-medium">Real DB totals</span>
              </div>
            </div>
          </div>
        </section>

        <section id="features" aria-labelledby="features-heading" className="space-y-6">
          <div>
            <h2
              id="features-heading"
              className="text-2xl font-semibold tracking-tight text-ink-primary"
            >
              Built for sustained deep work
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Every module shares a unified Postgres model with zero clutter.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <article
                key={feature.title}
                className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm"
              >
                <h3 className="text-base font-semibold text-ink-primary">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="workflow-heading"
          className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8"
        >
          <h2
            id="workflow-heading"
            className="text-2xl font-semibold tracking-tight text-ink-primary"
          >
            How QuietSpace works
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step} className="space-y-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-semibold text-accent">
                  {item.step}
                </span>
                <h3 className="text-base font-semibold text-ink-primary">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-heading" className="space-y-5">
          <h2
            id="faq-heading"
            className="text-2xl font-semibold tracking-tight text-ink-primary"
          >
            Frequently Asked Questions
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {FAQS.map((item) => (
              <article
                key={item.q}
                className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm"
              >
                <h3 className="text-sm font-semibold text-ink-primary">{item.q}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  {item.a}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 py-6 text-xs text-ink-secondary sm:flex-row">
          <p>QuietSpace — Calm Productivity &amp; Focus Management Workspace.</p>
          <div className="flex items-center gap-4">
            <Link to="/status" className="hover:text-ink-primary">
              System Status
            </Link>
            <Link to="/login" className="hover:text-ink-primary">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-ink-primary">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
