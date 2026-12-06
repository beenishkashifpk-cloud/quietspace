import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useDocumentMeta } from "../../hooks/useDocumentMeta";
import { ACTIVE_FOCUS_QUERY_KEY } from "../../hooks/useFocus";
import { getActiveFocusSession } from "../../services/focusService";
import type { FocusSession } from "../../types/focus";
import {
  computeLiveRemainingSeconds,
  computeRemainingTargetMs,
  formatCountdown,
} from "../../utils/focusTime";
import { ThemeToggle } from "../common/ThemeToggle";
import {
  AnalyticsIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  FocusIcon,
  GoalsIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  TasksIcon,
  WorkspaceIcon,
} from "../icons/Icons";
import { Badge } from "../ui/Badge";
import { cn } from "../ui/cn";
import { QuietSpaceLogo } from "./AuthSplitLayout";

interface AppLayoutProps {
  children: ReactNode;
}

interface ZenModeContextValue {
  zenMode: boolean;
  setZenMode: (next: boolean) => void;
}

const ZenModeContext = createContext<ZenModeContextValue>({
  zenMode: false,
  setZenMode: () => {},
});

export function useZenMode(): ZenModeContextValue {
  return useContext(ZenModeContext);
}

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  section: "core" | "insights" | "system";
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: "/app", label: "Workspace", end: true, icon: WorkspaceIcon, section: "core" },
  { to: "/focus", label: "Focus", icon: FocusIcon, section: "core" },
  { to: "/tasks", label: "Tasks", icon: TasksIcon, section: "core" },
  { to: "/calendar", label: "Calendar", icon: CalendarIcon, section: "core" },
  { to: "/goals", label: "Goals", icon: GoalsIcon, section: "insights" },
  { to: "/analytics", label: "Analytics", icon: AnalyticsIcon, section: "insights" },
  { to: "/settings", label: "Settings", icon: SettingsIcon, section: "system" },
];

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/app": { title: "Workspace", subtitle: "Daily command center" },
  "/focus": { title: "Focus Studio", subtitle: "Server-synchronized deep work" },
  "/tasks": { title: "Tasks", subtitle: "Priorities & deadlines" },
  "/calendar": { title: "Calendar", subtitle: "Time-horizon schedule" },
  "/goals": { title: "Goals", subtitle: "Targets & momentum" },
  "/analytics": { title: "Analytics", subtitle: "Focus intelligence" },
  "/settings": { title: "Settings", subtitle: "Profile, appearance & security" },
  "/account": { title: "Account", subtitle: "Identity & credentials" },
};

const SIDEBAR_SESSION_KEY = "quietspace-sidebar-collapsed";

function readCollapsedSession(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.sessionStorage.getItem(SIDEBAR_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

function getInitials(name?: string, email?: string): string {
  const source = (name || email || "Q").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function ActiveSessionUtilityPill({ currentPath }: { currentPath: string }) {
  const { data: activeSession } = useQuery<FocusSession | null>({
    queryKey: ACTIVE_FOCUS_QUERY_KEY,
    queryFn: getActiveFocusSession,
    enabled: false,
  });

  const [nowMs, setNowMs] = useState(() => Date.now());
  const targetEndMs = useMemo(() => {
    if (!activeSession || activeSession.status !== "active") {
      return null;
    }
    return computeRemainingTargetMs(activeSession, Date.now());
  }, [activeSession]);

  useEffect(() => {
    if (!activeSession || activeSession.status !== "active") {
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  if (
    !activeSession ||
    (activeSession.status !== "active" && activeSession.status !== "paused") ||
    currentPath === "/focus"
  ) {
    return null;
  }

  const remaining = computeLiveRemainingSeconds(activeSession, targetEndMs, nowMs);
  const isPaused = activeSession.status === "paused";

  return (
    <Link
      to="/focus"
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        isPaused
          ? "border-status-warning/30 bg-status-warning-bg text-status-warning hover:opacity-90"
          : "border-accent/25 bg-accent-soft text-accent-ink hover:opacity-90",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-2 w-2 rounded-full",
          isPaused ? "bg-status-warning" : "animate-pulse bg-accent",
        )}
      />
      <span className="hidden sm:inline">{isPaused ? "Paused" : "Focusing"}</span>
      <span className="font-mono font-semibold tabular-nums">
        {formatCountdown(remaining)}
      </span>
    </Link>
  );
}

export function AppLayout({ children }: AppLayoutProps) {
  useDocumentMeta({
    title: "Workspace — QuietSpace",
    noindex: true,
  });

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(readCollapsedSession);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [zenMode, setZenMode] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    if (location.pathname !== "/focus") {
      setZenMode(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        if (next) {
          window.sessionStorage.setItem(SIDEBAR_SESSION_KEY, "true");
        } else {
          window.sessionStorage.removeItem(SIDEBAR_SESSION_KEY);
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
      return next;
    });
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const routeInfo = ROUTE_TITLES[location.pathname] ?? {
    title: "Workspace",
    subtitle: "QuietSpace",
  };
  const initials = getInitials(user?.name, user?.email);

  const zenChromeClass = zenMode
    ? "opacity-25 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-300"
    : "transition-opacity duration-200";

  const renderNavSection = (
    section: NavItem["section"],
    heading: string,
    isMobileDrawer: boolean,
  ) => {
    const items = NAV_ITEMS.filter((item) => item.section === section);
    const showText = isMobileDrawer || !collapsed;

    return (
      <div className="space-y-1">
        {showText ? (
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            {heading}
          </p>
        ) : (
          <div aria-hidden="true" className="mx-3 my-2 border-t border-line" />
        )}
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={!showText ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  "group flex items-center rounded-xl text-sm font-medium transition-colors duration-150",
                  showText ? "gap-3 px-3 py-2" : "justify-center p-2.5",
                  isActive
                    ? "bg-accent-soft text-accent-ink"
                    : "text-ink-secondary hover:bg-subtle hover:text-ink-primary",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive
                        ? "text-accent-ink"
                        : "text-ink-muted group-hover:text-ink-primary",
                    )}
                  />
                  <span className={cn(!showText && "sr-only")}>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    );
  };

  const zenValue = useMemo(() => ({ zenMode, setZenMode }), [zenMode]);

  return (
    <ZenModeContext.Provider value={zenValue}>
      <div className="relative z-10 min-h-screen bg-transparent text-ink-primary">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:shadow-popover"
        >
          Skip to workspace content
        </a>

        {/* Desktop Fixed Sidebar */}
        <aside
          className={cn(
            "glass-chrome fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line/80 transition-[width,opacity] duration-200 lg:flex",
            collapsed ? "w-[72px]" : "w-60",
            zenChromeClass,
          )}
        >
          <div
            className={cn(
              "flex h-14 items-center border-b border-line",
              collapsed ? "justify-center px-2" : "justify-between px-4",
            )}
          >
            {!collapsed ? (
              <Link to="/" className="rounded-lg">
                <QuietSpaceLogo />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
            >
              {collapsed ? (
                <ChevronRightIcon className="h-4 w-4" />
              ) : (
                <ChevronLeftIcon className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav
            aria-label="Workspace navigation"
            className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-4"
          >
            {renderNavSection("core", "Execution", false)}
            {renderNavSection("insights", "Momentum", false)}
            {renderNavSection("system", "Preferences", false)}
          </nav>

          <div className="border-t border-line p-3">
            {!collapsed ? (
              <div className="space-y-2.5">
                <Link
                  to="/account"
                  className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-subtle"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink"
                  >
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink-primary">
                      {user?.name || "Workspace Member"}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink-primary disabled:opacity-55"
                >
                  <LogOutIcon className="h-3.5 w-3.5" />
                  <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Link
                  to="/account"
                  title={user?.name || user?.email || "Account overview"}
                  aria-label="Account overview"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink"
                >
                  {initials}
                </Link>
                <button
                  type="button"
                  title="Sign out"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary disabled:opacity-55"
                >
                  <LogOutIcon className="h-4 w-4" />
                  <span className="sr-only">
                    {isLoggingOut ? "Signing out..." : "Sign out"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile workspace menu"
            className="fixed inset-0 z-50 flex lg:hidden animate-fade-in"
          >
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface shadow-modal">
              <div className="flex h-14 items-center justify-between border-b border-line px-4">
                <Link to="/" onClick={() => setMobileOpen(false)}>
                  <QuietSpaceLogo />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink-primary"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>

              <nav
                aria-label="Mobile workspace navigation"
                className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
              >
                {renderNavSection("core", "Execution", true)}
                {renderNavSection("insights", "Momentum", true)}
                {renderNavSection("system", "Preferences", true)}
              </nav>

              <div className="border-t border-line p-4 space-y-3">
                <Link
                  to="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-subtle"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink"
                  >
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink-primary">
                      {user?.name}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-subtle px-3 py-2 text-xs font-medium text-ink-primary"
                >
                  <LogOutIcon className="h-3.5 w-3.5" />
                  <span>{isLoggingOut ? "Signing out..." : "Sign out"}</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Main Content Column */}
        <div
          className={cn(
            "flex min-h-screen min-w-0 flex-col overflow-x-clip transition-[padding] duration-200",
            collapsed ? "lg:pl-[72px]" : "lg:pl-60",
          )}
        >
          {/* Top Utility Bar */}
          <header
            className={cn(
              "glass-chrome sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line/80 px-4 sm:px-6 lg:px-8",
              zenChromeClass,
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary lg:hidden"
              >
                <MenuIcon className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 items-baseline gap-2.5">
                <span className="truncate text-sm font-semibold tracking-[-0.01em] text-ink-primary">
                  {routeInfo.title}
                </span>
                <span className="hidden truncate text-xs text-ink-muted md:inline">
                  &middot; {routeInfo.subtitle}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <ActiveSessionUtilityPill currentPath={location.pathname} />
              {user?.timezone ? (
                <Badge tone="neutral" size="sm" className="hidden sm:inline-flex">
                  {user.timezone}
                </Badge>
              ) : null}
              <ThemeToggle />
            </div>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
          >
            {children}
          </main>
        </div>
      </div>
    </ZenModeContext.Provider>
  );
}
