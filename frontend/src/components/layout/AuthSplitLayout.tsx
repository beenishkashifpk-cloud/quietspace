import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../common/ThemeToggle";
import { CheckCircleIcon, ClockIcon, SparkleCalmIcon } from "../icons/Icons";
import { Badge } from "../ui/Badge";

interface AuthSplitLayoutProps {
  badgeLabel: string;
  children: ReactNode;
}

export function QuietSpaceLogo({ showTag = false }: { showTag?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-white shadow-sm"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1">
          <circle cx="12" cy="12" r="7" />
          <path d="M14.5 14.5 19 19" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-base font-semibold tracking-[-0.02em] text-ink-primary">
        QuietSpace
      </span>
      {showTag ? (
        <Badge tone="accent" size="sm" className="hidden sm:inline-flex">
          Workspace
        </Badge>
      ) : null}
    </span>
  );
}

export function AuthSplitLayout({ badgeLabel, children }: AuthSplitLayoutProps) {
  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary">
      {/* Left architectural brand panel on desktop */}
      <aside
        aria-label="QuietSpace overview"
        className="relative hidden w-[46%] flex-col justify-between overflow-hidden border-r border-line bg-subtle p-8 lg:sticky lg:top-0 lg:flex lg:h-screen xl:w-[48%] xl:p-12"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-status-success/10 blur-3xl"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="rounded-xl">
            <QuietSpaceLogo />
          </Link>
          <Badge tone="accent" dot>
            Mindful Precision
          </Badge>
        </div>

        <div className="relative z-10 my-auto py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
            Calm Productivity &amp; Focus Architecture
          </p>
          <h2 className="mt-3 text-3xl font-semibold leading-[1.18] tracking-[-0.025em] text-ink-primary xl:text-4xl">
            Design your time.
            <br />
            Protect your focus.
            <br />
            Achieve more.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-secondary">
            A calm, distraction-free workspace uniting server-anchored focus sessions,
            timezone-aware tasks, interruption logging, and real activity analytics.
          </p>

          {/* Static architectural preview vignette */}
          <div className="mt-8 max-w-md rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between border-b border-line pb-3.5">
              <div className="flex items-center gap-2">
                <ClockIcon className="h-4 w-4 text-accent-ink" />
                <span className="text-xs font-semibold text-ink-primary">
                  Synchronized Focus Studio
                </span>
              </div>
              <Badge tone="success" dot>
                Server-anchored
              </Badge>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-subtle px-4 py-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Current Block
                </p>
                <p className="mt-0.5 text-sm font-medium text-ink-primary">
                  System Architecture Review
                </p>
              </div>
              <span className="font-mono text-xl font-semibold tabular-nums text-accent-ink">
                25:00
              </span>
            </div>

            <ul className="mt-4 space-y-2 text-xs text-ink-secondary">
              <li className="flex items-center gap-2">
                <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-status-success" />
                <span> Survives tab refreshes with PostgreSQL timestamp authority</span>
              </li>
              <li className="flex items-center gap-2">
                <SparkleCalmIcon className="h-3.5 w-3.5 shrink-0 text-accent-ink" />
                <span> Real activity goals and blocker trends in your local timezone</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="relative z-10 text-xs text-ink-muted">
          Secured with Argon2id password hashing, HttpOnly session cookies, and strict CSRF
          protection.
        </p>
      </aside>

      {/* Right interactive auth panel */}
      <div className="flex flex-1 flex-col justify-between px-4 py-5 sm:px-8 sm:py-6 lg:px-12">
        <div className="mx-auto flex w-full max-w-md items-center justify-between lg:max-w-lg">
          <Link to="/" className="rounded-xl lg:invisible">
            <QuietSpaceLogo />
          </Link>
          <div className="flex items-center gap-2.5">
            <Badge tone="neutral">{badgeLabel}</Badge>
            <ThemeToggle />
          </div>
        </div>

        <main className="mx-auto my-4 w-full max-w-[430px] animate-slide-up">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-7">
            {children}
          </div>
        </main>

        <div className="mx-auto flex w-full max-w-md items-center justify-between text-xs text-ink-muted lg:max-w-lg">
          <Link to="/" className="hover:text-ink-primary transition-colors">
            &larr; Back to QuietSpace home
          </Link>
          <Link to="/status" className="hover:text-ink-primary transition-colors">
            System status
          </Link>
        </div>
      </div>
    </div>
  );
}
