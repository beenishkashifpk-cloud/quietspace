import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AnalyticsIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  FlameIcon,
  FocusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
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
type TimerPresetKey = "pomodoro" | "deep" | "break";

const PREVIEW_TABS = [
  { value: "focus" as const, label: "Focus Studio" },
  { value: "tasks" as const, label: "Tasks & Horizon" },
  { value: "analytics" as const, label: "Intelligence" },
];

const TIMER_PRESETS: Record<
  TimerPresetKey,
  { label: string; totalSeconds: number; badge: string; tone: "accent" | "success" }
> = {
  pomodoro: {
    label: "Pomodoro 25m",
    totalSeconds: 25 * 60,
    badge: "Pomodoro · Focus",
    tone: "accent",
  },
  deep: {
    label: "Deep 50m",
    totalSeconds: 50 * 60,
    badge: "Deep Work · 50m",
    tone: "accent",
  },
  break: {
    label: "Break 5m",
    totalSeconds: 5 * 60,
    badge: "Short Break · Rest",
    tone: "success",
  },
};

const SAMPLE_BLOCKERS = [
  "Notification ping",
  "Context switch",
  "Unplanned chat",
  "Browser tab drift",
] as const;

interface PreviewTask {
  id: string;
  title: string;
  priority: "High" | "Medium" | "Low";
  tone: "danger" | "warning" | "neutral";
  meta: string;
  done: boolean;
}

const INITIAL_PREVIEW_TASKS: PreviewTask[] = [
  {
    id: "t-1",
    title: "Finalize API Security Specification",
    priority: "High",
    tone: "danger",
    meta: "Due 17:00 · Linked",
    done: false,
  },
  {
    id: "t-2",
    title: "Verify PostgreSQL session index",
    priority: "Medium",
    tone: "warning",
    meta: "Completed 11:20",
    done: true,
  },
  {
    id: "t-3",
    title: "Outline weekly focus targets",
    priority: "Low",
    tone: "neutral",
    meta: "Tomorrow · 09:30",
    done: false,
  },
];

const PULSE_DATA = {
  current: [
    { day: "Mon", pct: 58, mins: 115, tasks: 3 },
    { day: "Tue", pct: 80, mins: 160, tasks: 4 },
    { day: "Wed", pct: 66, mins: 130, tasks: 3 },
    { day: "Thu", pct: 94, mins: 190, tasks: 5 },
    { day: "Fri", pct: 84, mins: 170, tasks: 4 },
    { day: "Sat", pct: 42, mins: 85, tasks: 2 },
    { day: "Sun", pct: 72, mins: 145, tasks: 3 },
  ],
  previous: [
    { day: "Mon", pct: 46, mins: 90, tasks: 2 },
    { day: "Tue", pct: 62, mins: 125, tasks: 3 },
    { day: "Wed", pct: 54, mins: 110, tasks: 2 },
    { day: "Thu", pct: 70, mins: 140, tasks: 4 },
    { day: "Fri", pct: 68, mins: 135, tasks: 3 },
    { day: "Sat", pct: 35, mins: 70, tasks: 1 },
    { day: "Sun", pct: 52, mins: 105, tasks: 2 },
  ],
} as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    phase: "Plan",
    title: "Pick what matters today",
    detail: "Queue top priorities and set a realistic daily focus target.",
    metric: "3 priorities · 120m goal",
  },
  {
    step: "02",
    phase: "Focus",
    title: "Run a protected block",
    detail: "Link one task, enter Zen mode, and log blockers in one click.",
    metric: "25:00 synced · Zen active",
  },
  {
    step: "03",
    phase: "Reflect",
    title: "See your real rhythm",
    detail: "Spot peak local hours, streak days, and week-over-week gains.",
    metric: "09:00–11:00 peak window",
  },
] as const;

const FAQS = [
  {
    q: "What happens if I refresh or close my tab mid-session?",
    a: "Timers anchor to PostgreSQL timestamps—reopening recovers your exact remaining seconds automatically.",
  },
  {
    q: "How are my account credentials and workspace sessions secured?",
    a: "Argon2id hashing, HttpOnly session cookies, strict Origin checks, and per-session CSRF tokens—zero tokens in localStorage.",
  },
  {
    q: "Are goal progress and analytics based on real activity?",
    a: "100%. Every chart and goal bar aggregates finalized focus sessions and completed tasks in your IANA timezone.",
  },
  {
    q: "Can I change my timezone or permanently delete my data?",
    a: "Yes. Timezone updates re-align analytics instantly, and account deletion removes all owned records in one transaction.",
  },
] as const;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function ProductPreviewShowcase({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [activeTab, setActiveTab] = useState<PreviewTab>("focus");

  // Live Interactive Pomodoro Sandbox state (starts at 17:00 = 68% of 25m)
  const [preset, setPreset] = useState<TimerPresetKey>("pomodoro");
  const [secondsLeft, setSecondsLeft] = useState<number>(17 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [blockerCount, setBlockerCount] = useState<number>(0);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);

  // Live Interactive Tasks state
  const [tasks, setTasks] = useState<PreviewTask[]>(INITIAL_PREVIEW_TASKS);
  const [draftTask, setDraftTask] = useState<string>("");

  // Live Interactive Pulse state
  const [pulseWindow, setPulseWindow] = useState<"current" | "previous">("current");
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(3);

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const timerId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isRunning]);

  const activePreset = TIMER_PRESETS[preset];
  const progressPct = Math.round(
    ((activePreset.totalSeconds - secondsLeft) / activePreset.totalSeconds) * 100,
  );
  const clampedProgress = Math.min(100, Math.max(4, progressPct || 6));

  function handleSelectPreset(nextPreset: TimerPresetKey) {
    setPreset(nextPreset);
    setIsRunning(false);
    setSecondsLeft(TIMER_PRESETS[nextPreset].totalSeconds);
    setHasInteracted(true);
  }

  function handleToggleTimer() {
    if (secondsLeft === 0) {
      setSecondsLeft(activePreset.totalSeconds);
    }
    setIsRunning((prev) => !prev);
    setHasInteracted(true);
  }

  function handleResetTimer() {
    setIsRunning(false);
    setSecondsLeft(activePreset.totalSeconds);
    setBlockerCount(0);
    setHasInteracted(true);
  }

  function handleToggleTask(taskId: string) {
    setTasks((prev) =>
      prev.map((item) => (item.id === taskId ? { ...item, done: !item.done } : item)),
    );
    setHasInteracted(true);
  }

  function handleAddPreviewTask(event: FormEvent) {
    event.preventDefault();
    const trimmed = draftTask.trim();
    if (!trimmed) {
      return;
    }
    setTasks((prev) => [
      {
        id: `t-${Date.now()}`,
        title: trimmed,
        priority: "High",
        tone: "accent" === "accent" ? "danger" : "neutral",
        meta: "Just added · Ready",
        done: false,
      },
      ...prev.slice(0, 3),
    ]);
    setDraftTask("");
    setHasInteracted(true);
  }

  const completedTasksCount = tasks.filter((t) => t.done).length;
  const taskGoalPct = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;
  const activeBars = PULSE_DATA[pulseWindow];
  const activeDay = activeBars[selectedDayIdx] ?? activeBars[3];

  return (
    <div
      aria-label="Workspace preview"
      className="relative rounded-3xl border border-line bg-surface p-5 shadow-popover sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "h-2.5 w-2.5 rounded-full transition-colors",
              isRunning ? "bg-status-success animate-pulse" : "bg-accent",
            )}
          />
          <span className="text-xs font-semibold text-ink-primary">
            Try It Live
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

      <div className="mt-5 min-h-[324px]">
        {activeTab === "focus" ? (
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-line bg-subtle/55 p-4 text-center animate-fade-in sm:p-5">
            {/* Preset Selector Pills */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-line bg-surface p-0.5">
                {(Object.keys(TIMER_PRESETS) as TimerPresetKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPreset(key)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all",
                      preset === key
                        ? "bg-accent text-white shadow-sm"
                        : "text-ink-secondary hover:text-ink-primary",
                    )}
                  >
                    {TIMER_PRESETS[key].label}
                  </button>
                ))}
              </div>
              <Badge tone={isRunning ? "success" : activePreset.tone} dot>
                {isRunning ? "Live Countdown" : activePreset.badge}
              </Badge>
            </div>

            {/* Circular Progress Ring with Rhythmic Pound / Pulse Aura */}
            <div className="relative my-1 flex items-center justify-center">
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute h-40 w-40 rounded-full border-2",
                  activePreset.tone === "success"
                    ? "border-status-success/40"
                    : "border-accent/40",
                  isRunning ? "animate-pulse-ring" : "animate-breathe-soft",
                )}
              />
              {isRunning ? (
                <span
                  aria-hidden="true"
                  style={{ animationDelay: "1.1s" }}
                  className={cn(
                    "pointer-events-none absolute h-40 w-40 rounded-full border",
                    activePreset.tone === "success"
                      ? "border-status-success/30"
                      : "border-accent/30",
                    "animate-pulse-ring",
                  )}
                />
              ) : null}

              <ProgressRing
                progress={clampedProgress}
                size={156}
                strokeWidth={7}
                tone={activePreset.tone}
              >
                <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                  {secondsLeft === 0 ? "Complete" : isRunning ? "Focusing" : "Remaining"}
                </span>
                <span className="mt-0.5 font-mono text-3xl font-semibold tabular-nums text-ink-primary">
                  {formatClock(secondsLeft)}
                </span>
              </ProgressRing>
            </div>

            {/* Interactive Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleToggleTimer}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-sm transition-all active:scale-[0.98]",
                  isRunning
                    ? "bg-ink-primary hover:opacity-90"
                    : "bg-accent hover:bg-accent-hover",
                )}
              >
                {isRunning ? (
                  <>
                    <PauseIcon className="h-3.5 w-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <PlayIcon className="h-3.5 w-3.5" />
                    <span>Start Demo</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetTimer}
                aria-label="Reset demo timer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink-primary"
              >
                <RotateCcwIcon className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBlockerCount((c) => c + 1);
                  setHasInteracted(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-accent-ink"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Log Blocker</span>
              </button>
            </div>

            {/* Linked Task + Live Blocker Readout */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-left text-xs">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-primary">
                  { tasks.find((t) => !t.done)?.title ?? "All priority tasks completed!" }
                </p>
                <p className="text-[11px] text-ink-muted">
                  {blockerCount === 0
                    ? "Zero interruptions logged"
                    : `${blockerCount} logged · Latest: ${SAMPLE_BLOCKERS[(blockerCount - 1) % SAMPLE_BLOCKERS.length]}`}
                </p>
              </div>
              <Badge tone={blockerCount === 0 ? "success" : "warning"}>
                {blockerCount === 0 ? "Pure flow" : `${blockerCount} blocker${blockerCount > 1 ? "s" : ""}`}
              </Badge>
            </div>
          </div>
        ) : activeTab === "tasks" ? (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                <TasksIcon className="h-4 w-4 text-accent-ink" />
                <span>Priority Queue</span>
              </div>
              <span className="text-[11px] text-ink-muted">Click any task to complete</span>
            </div>

            <form onSubmit={handleAddPreviewTask} className="flex gap-2">
              <input
                type="text"
                value={draftTask}
                onChange={(e) => setDraftTask(e.target.value)}
                placeholder="Type a task and press Enter..."
                aria-label="Add interactive preview task"
                className="h-9 flex-1 rounded-xl border border-line bg-subtle/50 px-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <PlusIcon className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>

            <div className="space-y-2">
              {tasks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleTask(item.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-subtle/45 px-3.5 py-2.5 text-left transition-all hover:border-line-strong hover:bg-subtle"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors",
                        item.done
                          ? "border-status-success bg-status-success text-white"
                          : "border-line-strong bg-surface",
                      )}
                    >
                      {item.done ? <CheckIcon className="h-3 w-3" /> : null}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-xs font-medium transition-colors",
                          item.done ? "line-through text-ink-muted" : "text-ink-primary",
                        )}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] text-ink-muted">{item.meta}</p>
                    </div>
                  </div>
                  <Badge tone={item.done ? "success" : item.tone}>
                    {item.done ? "Done" : item.priority}
                  </Badge>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-ink-secondary">
                  Daily Momentum ({completedTasksCount}/{tasks.length} tasks)
                </span>
                <span className="font-mono font-semibold tabular-nums text-accent-ink">
                  {taskGoalPct}%
                </span>
              </div>
              <ProgressBar
                value={taskGoalPct}
                max={100}
                size="sm"
                tone={taskGoalPct === 100 ? "success" : "accent"}
                ariaLabel="Preview goal progress"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                <AnalyticsIcon className="h-4 w-4 text-accent-ink" />
                <span>7-Day Focus Pulse</span>
              </div>

              <div className="inline-flex rounded-xl border border-line bg-subtle p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setPulseWindow("current");
                    setHasInteracted(true);
                  }}
                  className={cn(
                    "rounded-lg px-2.5 py-1 font-medium transition-colors",
                    pulseWindow === "current"
                      ? "bg-surface text-ink-primary shadow-sm"
                      : "text-ink-muted hover:text-ink-primary",
                  )}
                >
                  This Week
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPulseWindow("previous");
                    setHasInteracted(true);
                  }}
                  className={cn(
                    "rounded-lg px-2.5 py-1 font-medium transition-colors",
                    pulseWindow === "previous"
                      ? "bg-surface text-ink-primary shadow-sm"
                      : "text-ink-muted hover:text-ink-primary",
                  )}
                >
                  Last Week
                </button>
              </div>
            </div>

            <div className="grid h-40 grid-cols-7 items-end gap-2 rounded-2xl border border-line bg-subtle/50 px-3.5 pb-3 pt-5">
              {activeBars.map((bar, idx) => {
                const isSelected = idx === selectedDayIdx;
                return (
                  <button
                    key={bar.day}
                    type="button"
                    onClick={() => {
                      setSelectedDayIdx(idx);
                      setHasInteracted(true);
                    }}
                    onMouseEnter={() => setSelectedDayIdx(idx)}
                    aria-label={`${bar.day}: ${bar.mins} minutes focused`}
                    className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
                  >
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={cn(
                          "w-full rounded-t-lg transition-all duration-500 ease-out",
                          isSelected
                            ? "bg-accent shadow-sm"
                            : "bg-accent/45 group-hover:bg-accent/75",
                        )}
                        style={{ height: `${bar.pct}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        "font-mono text-[10px] font-medium transition-colors",
                        isSelected ? "text-accent-ink" : "text-ink-muted",
                      )}
                    >
                      {bar.day}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
                <p className="text-[11px] text-ink-muted">{activeDay.day} Output</p>
                <p className="mt-0.5 font-mono font-semibold tabular-nums text-ink-primary">
                  {activeDay.mins}m · {activeDay.tasks} tasks
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface px-3 py-2.5">
                <p className="text-[11px] text-ink-muted">Week-over-Week</p>
                <p className="mt-0.5 font-semibold text-status-success">
                  {pulseWindow === "current" ? "+28% focus time" : "Baseline week"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {hasInteracted ? (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-soft/80 px-3.5 py-2 text-xs animate-slide-up">
          <span className="font-medium text-ink-primary">
            Want to save real sessions to your dashboard?
          </span>
          <Link
            to={isAuthenticated ? "/focus" : "/register"}
            className="shrink-0 font-semibold text-accent-ink hover:underline"
          >
            {isAuthenticated ? "Open Studio →" : "Save for free →"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function LandingPage() {
  useDocumentMeta({
    title: "QuietSpace — Calm Focus & Productivity Workspace",
    description:
      "Design your time. Protect your focus. Synchronized Pomodoro studio, task horizon, distraction logger, and real-data focus analytics.",
    noindex: false,
  });

  const { isAuthenticated } = useAuth();
  const [activeWorkflowIdx, setActiveWorkflowIdx] = useState<number>(1);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas text-ink-primary">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium text-white"
      >
        Skip to content
      </a>

      <PublicHeader showSectionAnchors />

      <main
        id="landing-main"
        className="mx-auto max-w-6xl space-y-20 px-4 py-10 sm:space-y-24 sm:px-6 sm:py-16 lg:px-8"
      >
        {/* Hero Section */}
        <section className="relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 space-y-5 lg:col-span-6">
            <Badge tone="accent" size="md" dot>
              Interactive Focus Workspace
            </Badge>

            <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink-primary sm:text-5xl lg:text-[52px]">
              Design your time. Protect your focus. Achieve more.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-ink-secondary sm:text-lg">
              Synchronized Pomodoro blocks, clear task horizons, and honest focus
              analytics—in one calm workspace.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover"
                >
                  Go to Your Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-accent px-5 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover"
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

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-xs font-medium text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <ClockIcon className="h-4 w-4 text-accent-ink" />
                Zero-drift server timer
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircleIcon className="h-4 w-4 text-status-success" />
                HttpOnly + CSRF auth
              </span>
              <span className="inline-flex items-center gap-1.5">
                <SparkleCalmIcon className="h-4 w-4 text-accent-ink" />
                Light &amp; Dark modes
              </span>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <ProductPreviewShowcase isAuthenticated={isAuthenticated} />
          </div>
        </section>

        {/* Visual Bento Feature Showcase */}
        <section id="features" aria-labelledby="features-heading" className="space-y-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
                Visual Overview
              </p>
              <h2
                id="features-heading"
                className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
              >
                Built for sustained deep work
              </h2>
            </div>
            <p className="text-sm text-ink-secondary">
              Four focused tools. Zero bloated menus.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Visual Spotlight Card 1: Focus Sanctuary Image */}
            <Card
              variant="interactive"
              padding="none"
              className="group overflow-hidden lg:col-span-7"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-subtle">
                <img
                  src="/images/quietspace-sanctuary.jpg"
                  alt="Minimalist QuietSpace desk dial with glowing indigo focus ring and stacked priority task cards"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-ink-primary shadow-sm backdrop-blur-md animate-float-slow">
                    <FocusIcon className="h-3.5 w-3.5 text-accent-ink" />
                    Server-Synced Timer
                  </span>
                  <span className="rounded-full bg-black/55 px-2.5 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-md">
                    1–240m · Auto-Recovery
                  </span>
                </div>
              </div>

              <div className="space-y-3 p-5 sm:p-6">
                <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                  Calm Pomodoro &amp; Zen Studio
                </h3>
                <p className="text-sm text-ink-secondary">
                  Anchored to PostgreSQL timestamps—tab refreshes and sleep never drift.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge tone="accent">Zen Chrome Dimming</Badge>
                  <Badge tone="neutral">Task Linking</Badge>
                  <Badge tone="success">Duration Cap Guard</Badge>
                </div>
              </div>
            </Card>

            {/* Visual Spotlight Card 2: Time & Focus Intelligence Image */}
            <Card
              variant="interactive"
              padding="none"
              className="group flex flex-col justify-between overflow-hidden lg:col-span-5"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141722]">
                <img
                  src="/images/quietspace-rhythm.jpg"
                  alt="Isometric frosted indigo focus bars orbited by pulse rings and an emerald completion sphere"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute right-3.5 top-3.5">
                  <span
                    style={{ animationDelay: "0.8s" }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md animate-float-slow"
                  >
                    <FlameIcon className="h-3.5 w-3.5 text-emerald-400" />
                    100% Real Activity
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between space-y-3 p-5 sm:p-6">
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                    Honest Focus Intelligence
                  </h3>
                  <p className="text-sm text-ink-secondary">
                    Streaks, goals, and peak local hours computed straight from real completions.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge tone="info">IANA Timezone Exact</Badge>
                  <Badge tone="neutral">Daily · Weekly · Monthly</Badge>
                </div>
              </div>
            </Card>

            {/* Compact Interactive Card 3: Horizon Planning */}
            <Card
              variant="interactive"
              padding="md"
              className="flex flex-col justify-between gap-4 lg:col-span-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-ink-primary">
                    Tasks &amp; Calendar Horizon
                  </h3>
                  <p className="text-sm text-ink-secondary">
                    Prioritize deadlines across Day, Week, and Month views.
                  </p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
                  <CalendarIcon className="h-5 w-5" />
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-subtle/50 p-2.5 text-center text-xs">
                <div className="rounded-lg bg-surface py-2 shadow-sm">
                  <p className="font-mono text-[11px] font-semibold text-accent-ink">Day</p>
                  <p className="text-[10px] text-ink-muted">Time-blocked</p>
                </div>
                <div className="rounded-lg bg-surface py-2 shadow-sm">
                  <p className="font-mono text-[11px] font-semibold text-ink-primary">Week</p>
                  <p className="text-[10px] text-ink-muted">7-day grid</p>
                </div>
                <div className="rounded-lg bg-surface py-2 shadow-sm">
                  <p className="font-mono text-[11px] font-semibold text-ink-primary">Month</p>
                  <p className="text-[10px] text-ink-muted">Deadlines</p>
                </div>
              </div>
            </Card>

            {/* Compact Interactive Card 4: Distraction Capture */}
            <Card
              variant="interactive"
              padding="md"
              className="flex flex-col justify-between gap-4 lg:col-span-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-ink-primary">
                    Instant Blocker Logging
                  </h3>
                  <p className="text-sm text-ink-secondary">
                    Pinpoint what breaks your flow across eight structured categories.
                  </p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
                  <SparkleCalmIcon className="h-5 w-5" />
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-subtle/50 p-2.5">
                {[
                  "Notifications",
                  "Social Media",
                  "Meetings",
                  "Context Switch",
                  "Environment",
                ].map((chip, i) => (
                  <span
                    key={chip}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium",
                      i === 0
                        ? "bg-accent text-white shadow-sm"
                        : "border border-line bg-surface text-ink-secondary",
                    )}
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </Card>
          </div>
        </section>

        {/* Interactive 3-Step Daily Loop */}
        <section
          id="how-it-works"
          aria-labelledby="workflow-heading"
          className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-10"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
                Daily Cadence
              </p>
              <h2
                id="workflow-heading"
                className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
              >
                How QuietSpace works
              </h2>
            </div>
            <p className="text-xs font-medium text-ink-muted">
              Select a stage to inspect the loop
            </p>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item, idx) => {
              const isSelected = activeWorkflowIdx === idx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveWorkflowIdx(idx)}
                  className={cn(
                    "group relative rounded-2xl border p-5 text-left transition-all duration-200",
                    isSelected
                      ? "border-accent bg-accent-soft/45 shadow-sm -translate-y-0.5"
                      : "border-line bg-subtle/40 hover:border-line-strong hover:bg-subtle/75",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-lg font-mono text-xs font-semibold transition-colors",
                        isSelected
                          ? "bg-accent text-white"
                          : "bg-surface text-ink-secondary border border-line",
                      )}
                    >
                      {item.step}
                    </span>
                    <Badge tone={isSelected ? "accent" : "neutral"}>{item.phase}</Badge>
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-ink-primary">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-ink-secondary">{item.detail}</p>

                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 font-mono text-[11px] font-medium text-ink-primary">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        isSelected ? "bg-accent animate-pulse" : "bg-ink-muted",
                      )}
                    />
                    {item.metric}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Concise Scannable FAQ Accordion */}
        <section id="faq" aria-labelledby="faq-heading" className="space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent-ink">
              Quick Answers
            </p>
            <h2
              id="faq-heading"
              className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-line rounded-2xl border border-line bg-surface shadow-card">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `faq-panel-${idx}`;
              return (
                <div key={item.q} className="px-5 py-3.5 sm:px-6">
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
                      className="mt-2 pr-6 text-sm text-ink-secondary animate-fade-in"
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
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent/15 blur-3xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-accent/10 blur-3xl"
          />

          <div className="relative z-10 mx-auto max-w-lg space-y-3.5">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
              Start your next focus block in 30 seconds.
            </h2>
            <p className="text-sm text-ink-secondary">
              Free personal workspace. Zero clutter, real momentum.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover"
                >
                  Return to Workspace
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover"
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
              &middot; Calm Focus &amp; Time Architecture
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="transition-colors hover:text-ink-primary">
              Features
            </a>
            <Link to="/status" className="transition-colors hover:text-ink-primary">
              System Status
            </Link>
            <Link to="/login" className="transition-colors hover:text-ink-primary">
              Sign in
            </Link>
            <Link to="/register" className="transition-colors hover:text-ink-primary">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
