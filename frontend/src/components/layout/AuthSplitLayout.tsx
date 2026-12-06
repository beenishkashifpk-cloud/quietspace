import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../common/ThemeToggle";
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
    <div className="relative z-10 flex min-h-screen bg-transparent text-ink-primary">
      {/* Left visual brand panel on desktop */}
      <aside
        aria-label="QuietSpace overview"
        className="glass-chrome relative hidden w-[46%] flex-col justify-between overflow-hidden border-r border-line/80 p-8 lg:sticky lg:top-0 lg:flex lg:h-screen xl:w-[48%] xl:p-12"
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
            Calm Workspace
          </Badge>
        </div>

        <div className="relative z-10 my-auto space-y-6 py-4">
          <h2 className="text-3xl font-semibold leading-[1.16] tracking-[-0.025em] text-ink-primary xl:text-4xl">
            Design your time.
            <br />
            Protect your focus.
            <br />
            Achieve more.
          </h2>

          <p className="max-w-sm text-sm text-ink-secondary">
            Deep work, clear priorities, and daily momentum in one quiet place.
          </p>

          <div className="max-w-md overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            <div className="aspect-[16/9] w-full overflow-hidden bg-subtle">
              <img
                src="/images/quietspace-sanctuary.jpg"
                alt="Minimalist QuietSpace focus dial and task cards"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-ink-muted">
          QuietSpace &middot; Personal Focus Studio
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
          <div className="glass-card-elevated rounded-2xl p-6 sm:p-7">
            {children}
          </div>
        </main>

        <div className="mx-auto flex w-full max-w-md items-center justify-start text-xs text-ink-muted lg:max-w-lg">
          <Link to="/" className="transition-colors hover:text-ink-primary">
            &larr; Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
