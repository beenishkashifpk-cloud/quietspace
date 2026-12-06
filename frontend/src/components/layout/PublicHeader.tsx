import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ThemeToggle } from "../common/ThemeToggle";
import { QuietSpaceLogo } from "./AuthSplitLayout";

interface PublicHeaderProps {
  showSectionAnchors?: boolean;
}

export function PublicHeader({ showSectionAnchors = false }: PublicHeaderProps) {
  const { isAuthenticated, user } = useAuth();

  return (
    <header className="glass-chrome sticky top-0 z-30 border-b border-line/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="rounded-xl">
            <QuietSpaceLogo />
          </Link>

          {showSectionAnchors ? (
            <nav
              aria-label="Section links"
              className="hidden items-center gap-1 lg:flex"
            >
              <a
                href="#features"
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary"
              >
                How it works
              </a>
              <a
                href="#faq"
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary"
              >
                FAQ
              </a>
            </nav>
          ) : null}
        </div>

        <nav aria-label="Public navigation" className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/app"
              className="inline-flex h-9 max-w-[132px] min-w-0 items-center justify-center whitespace-nowrap rounded-lg bg-accent px-3 text-xs font-medium text-white shadow-sm transition-colors hover:bg-accent-hover sm:max-w-none sm:px-4 sm:text-sm"
            >
              <span className="truncate">Open Workspace ({user?.name})</span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden h-9 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary sm:inline-flex"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-accent px-3 text-xs font-medium text-white shadow-sm transition-colors hover:bg-accent-hover sm:px-4 sm:text-sm"
              >
                Create free account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
