import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AnalyticsIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  FocusIcon,
  GoalsIcon,
  SparkleCalmIcon,
  TasksIcon,
} from "../components/icons/Icons";
import { QuietSpaceLogo } from "../components/layout/AuthSplitLayout";
import { PublicHeader } from "../components/layout/PublicHeader";
import {
  Badge,
  Card,
  ProgressBar,
  ProgressRing,
  SegmentedControl,
  cn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

type PreviewTab = "focus" | "tasks" | "analytics";

const PREVIEW_TABS = [
  { value: "focus" as const, label: "Focus Studio" },
  { value: "tasks" as const, label: "Tasks & Horizon" },
  { value: "analytics" as const, label: "Intelligence" },
];

const FEATURES = [
  {
    tag: "PostgreSQL Timestamp Authority",
    title: "Server-Synchronized Focus Timer",
    description:
      "Run Pomodoro, short break, long break, or custom 1–240 minute sessions anchored to server timestamps so refreshes, sleep, and tab switches never drift or inflate focus time.",
    icon: FocusIcon,
    highlight: "Caps elapsed duration at planned target automatically",
  },
  {
    tag: "Timezone-Aware Execution",
    title: "Structured Task & Calendar Planning",
    description:
      "Organize priorities, filter overdue commitments, link tasks directly to live focus intervals, and inspect deadlines across Day, Week, and Month views.",
    icon: CalendarIcon,
    highlight: "UTC storage with local IANA boundary precision",
  },
  {
    tag: "Real-Time Blocker Capture",
    title: "Interruption & Distraction Logging",
    description:
      "Record interruptions across eight structured categories alongside active or completed focus blocks to uncover exactly what fragments your attention.",
    icon: SparkleCalmIcon,
    highlight: "Categorized blocker tracking with instant notes",
  },
  {
    tag: "Zero Fabricated Metrics",
    title: "Activity-Backed Goals & Intelligence",
    description:
      "Track daily, weekly, and monthly focus targets computed straight from completed sessions and tasks—paired with peak local hours and week-over-week pulse.",
    icon: GoalsIcon,
    highlight: "Live SQL aggregation in your personal timezone",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    phase: "Plan",
    title: "Choose your commitment",
    detail:
      "Queue high-priority tasks with clear deadlines and define a realistic daily or weekly focus target calibrated to your own schedule.",
  },
  {
    step: "02",
    phase: "Focus",
    title: "Enter an isolated focus block",
    detail:
      "Link a task to your timer, engage calm Zen mode, pause and resume accurately when needed, and capture any distractions in two clicks.",
  },
  {
    step: "03",
    phase: "Reflect",
    title: "Review real-data patterns",
    detail:
      "Inspect your most productive local hours, streak consistency, and recurring blocker shares inside the Focus Intelligence dashboard.",
  },
] as const;

const FAQS = [
  {
    q: "How does QuietSpace handle browser refreshes during an active timer?",
    a: "Every focus session's start timestamp, accumulated pause durations, and planned duration live in PostgreSQL. Reloading or reopening your browser recovers your exact remaining seconds—and safely completes sessions that expired while your tab was closed.",
  },
  {
    q: "How are my account credentials and workspace sessions secured?",
    a: "Passwords use Argon2id hashing and sessions rely on HttpOnly cookies backed by SHA-256 server-side token hashes, strict Origin verification, and per-session CSRF tokens—never exposing auth tokens in localStorage.",
  },
  {
    q: "Are analytics and goal percentages calculated from real database activity?",
    a: "Yes. Goal progress for focus minutes and completed tasks is computed dynamically from your actual finalized sessions and completed tasks within your configured IANA timezone boundaries.",
  },
  {
    q: "What happens if I update my timezone or delete my account?",
    a: "Updating your IANA timezone in Settings immediately re-aligns Goals, Calendar windows, and Analytics to your local midnight boundaries. Deleting your account permanently removes all owned sessions, tasks, distractions, and goals in one atomic transaction.",
  },
] as const;

function ProductPreviewShowcase() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("focus");

  return (
    <div
      aria-label="Workspace preview"
      className="rounded-2xl border border-line bg-surface p-5 shadow-popover sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="ml-1 text-xs font-medium text-ink-muted">
            Interactive Preview
          </span>
        </div>
        <SegmentedControl
          ariaLabel="Workspace module preview"
          size="sm"
          options={PREVIEW_TABS}
          value={activeTab}
          onChange={setActiveTab}
        />
      </div>

      <div className="mt-5 min-h-[296px]">
        {activeTab === "focus" ? (
          <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-line bg-subtle/60 p-5 text-center animate-fade-in">
            <div className="flex w-full items-center justify-between">
              <Badge tone="accent" dot>
                Pomodoro · Active
              </Badge>
              <span className="text-xs text-ink-muted">Zen Focus Ready</span>
            </div>

            <ProgressRing progress={68} size={160} strokeWidth={7} tone="accent">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Remaining
              </span>
              <span className="mt-0.5 font-mono text-3xl font-semibold tabular-nums text-ink-primary">
                17:00
              </span>
            </ProgressRing>

            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left text-xs">
              <div>
                <p className="text-[11px] text-ink-muted">Linked Task</p>
                <p className="font-medium text-ink-primary">
                  Finalize API Security Specification
                </p>
              </div>
              <Badge tone="success">0 distractions</Badge>
            </div>
          </div>
        ) : activeTab === "tasks" ? (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                <TasksIcon className="h-4 w-4 text-accent-ink" />
                <span>Priority Queue</span>
              </div>
              <Badge tone="neutral">Today&apos;s Horizon</Badge>
            </div>

            {[
              {
                title: "Finalize API Security Specification",
                priority: "High",
                tone: "danger" as const,
                meta: "Due 17:00 · Linked to timer",
                done: false,
              },
              {
                title: "Review PostgreSQL composite index migration",
                priority: "Medium",
                tone: "warning" as const,
                meta: "Completed 11:20",
                done: true,
              },
              {
                title: "Prepare weekly focus retrospective notes",
                priority: "Low",
                tone: "neutral" as const,
                meta: "Scheduled Tomorrow",
                done: false,
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle/50 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border",
                      item.done
                        ? "border-status-success bg-status-success text-white"
                        : "border-line-strong bg-surface",
                    )}
                  >
                    {item.done ? "✓" : ""}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        "truncate text-xs font-medium",
                        item.done ? "line-through text-ink-muted" : "text-ink-primary",
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{item.meta}</p>
                  </div>
                </div>
                <Badge tone={item.tone}>{item.priority}</Badge>
              </div>
            ))}

            <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-ink-secondary">
                  Weekly Focus Goal (600m)
                </span>
                <span className="font-mono font-semibold tabular-nums text-accent-ink">
                  75%
                </span>
              </div>
              <ProgressBar value={75} max={100} size="sm" tone="accent" ariaLabel="Preview goal progress" />
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                <AnalyticsIcon className="h-4 w-4 text-accent-ink" />
                <span>7-Day Focus Pulse (Sample View)</span>
              </div>
              <Badge tone="success">+18% vs prior wk</Badge>
            </div>

            <div className="grid grid-cols-7 items-end gap-2 rounded-xl border border-line bg-subtle/50 px-4 pb-3 pt-6 h-40">
              {[
                { day: "Mon", pct: 55 },
                { day: "Tue", pct: 78 },
                { day: "Wed", pct: 64 },
                { day: "Thu", pct: 92 },
                { day: "Fri", pct: 84 },
                { day: "Sat", pct: 40 },
                { day: "Sun", pct: 70 },
              ].map((bar) => (
                <div key={bar.day} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-md bg-accent/85 transition-all duration-300"
                      style={{ height: `${bar.pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-ink-muted">{bar.day}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
                <p className="text-[11px] text-ink-muted">Peak Local Window</p>
                <p className="mt-0.5 font-mono font-semibold text-ink-primary">
                  09:00 – 11:00
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
                <p className="text-[11px] text-ink-muted">Primary Blocker</p>
                <p className="mt-0.5 font-semibold text-ink-primary">
                  Notifications (34%)
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function LandingPage() {
  useDocumentMeta({
    title: "QuietSpace — Calm Focus & Productivity Workspace",
    description:
      "Design your time. Protect your focus. Server-synchronized Pomodoro timer, task planner, distraction logger, and timezone-accurate analytics.",
    noindex: false,
  });

  const { isAuthenticated } = useAuth();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas text-ink-primary">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <PublicHeader showSectionAnchors />

      <main
        id="landing-main"
        className="mx-auto max-w-6xl space-y-20 px-4 py-12 sm:space-y-24 sm:px-6 sm:py-16 lg:px-8"
      >
        {/* Hero Section */}
        <section className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 space-y-6 lg:col-span-6">
            <Badge tone="accent" size="md" dot>
              Calm Productivity &amp; Focus Architecture
            </Badge>

            <h1 className="text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-ink-primary sm:text-5xl lg:text-[52px]">
              Design your time. Protect your focus. Achieve more.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              QuietSpace unites server-synchronized focus timers, structured task
              scheduling, interruption logging, and activity-backed goals inside a calm
              personal workspace built on real records.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                >
                  Go to Your Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                  >
                    Start Focusing Today
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink-primary shadow-sm transition-colors hover:border-line-strong hover:bg-subtle"
                  >
                    Sign in to Workspace
                  </Link>
                </>
              )}
              <Link
                to="/status"
                className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl px-3 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary"
              >
                System Status
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-line pt-5 text-xs text-ink-secondary sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <ClockIcon className="h-4 w-4 shrink-0 text-accent-ink" />
                <span>Server-anchored timing</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 shrink-0 text-status-success" />
                <span>HttpOnly + CSRF sessions</span>
              </div>
              <div className="flex items-center gap-2">
                <SparkleCalmIcon className="h-4 w-4 shrink-0 text-accent-ink" />
                <span>Light &amp; Dark native UI</span>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <ProductPreviewShowcase />
          </div>
        </section>

        {/* Bento Feature Grid */}
        <section id="features" aria-labelledby="features-heading" className="space-y-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
              Unified Architecture
            </p>
            <h2
              id="features-heading"
              className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
            >
              Built for sustained deep work
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Every module shares one PostgreSQL source of truth—keeping your schedule,
              active timer, interruption log, and progress targets seamlessly aligned.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  variant="interactive"
                  padding="md"
                  className="flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
                        <Icon className="h-5 w-5" />
                      </span>
                      <Badge tone="neutral">{feature.tag}</Badge>
                    </div>
                    <h3 className="mt-4 text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {feature.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 border-t border-line pt-3.5 text-xs font-medium text-ink-muted">
                    <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-status-success" />
                    <span>{feature.highlight}</span>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section
          id="how-it-works"
          aria-labelledby="workflow-heading"
          className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-10"
        >
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
              Daily Cadence
            </p>
            <h2
              id="workflow-heading"
              className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
            >
              How QuietSpace works
            </h2>
            <p className="mt-2 text-sm text-ink-secondary">
              A calm three-stage loop from intentional planning to honest reflection.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-line bg-subtle/50 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-xs font-mono font-semibold text-white">
                    {item.step}
                  </span>
                  <Badge tone="accent">{item.phase}</Badge>
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive FAQ Accordion */}
        <section id="faq" aria-labelledby="faq-heading" className="space-y-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
              Transparency &amp; Security
            </p>
            <h2
              id="faq-heading"
              className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-line rounded-2xl border border-line bg-surface shadow-card">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `faq-panel-${idx}`;
              return (
                <div key={item.q} className="px-5 py-4 sm:px-6">
                  <h3>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-1 text-left text-sm font-semibold text-ink-primary transition-colors hover:text-accent-ink sm:text-base"
                    >
                      <span>{item.q}</span>
                      <ChevronDownIcon
                        className={cn(
                          "h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200",
                          isOpen && "rotate-180 text-accent-ink",
                        )}
                      />
                    </button>
                  </h3>
                  {isOpen ? (
                    <div
                      id={panelId}
                      className="mt-2.5 pr-6 text-sm leading-relaxed text-ink-secondary animate-fade-in"
                    >
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Closing CTA Band */}
        <section
          aria-label="Get started"
          className="relative overflow-hidden rounded-3xl border border-accent/25 bg-accent-soft px-6 py-10 text-center sm:px-12 sm:py-12"
        >
          <div className="relative z-10 mx-auto max-w-xl space-y-4">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
              Ready to protect your next deep-work block?
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
              Create your personal workspace in seconds and start tracking real focus
              momentum across tasks, intervals, and goals.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                >
                  Return to Workspace
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
                  >
                    Create Free Workspace
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-line bg-surface px-5 text-sm font-medium text-ink-primary transition-colors hover:bg-subtle"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-ink-secondary sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <QuietSpaceLogo />
            <span className="hidden text-ink-muted sm:inline">
              &middot; Calm Productivity &amp; Focus Management
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="hover:text-ink-primary transition-colors">
              Features
            </a>
            <Link to="/status" className="hover:text-ink-primary transition-colors">
              System Status
            </Link>
            <Link to="/login" className="hover:text-ink-primary transition-colors">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-ink-primary transition-colors">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
