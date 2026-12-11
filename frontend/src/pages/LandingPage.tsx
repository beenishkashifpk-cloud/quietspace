import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AnalyticsIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  FlameIcon,
  FocusIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  SparkleCalmIcon,
  SunIcon,
  TasksIcon,
} from "../components/icons/Icons";
import { QuietSpaceLogo } from "../components/layout/AuthSplitLayout";
import { PublicHeader } from "../components/layout/PublicHeader";
import {
  Badge,
  ProgressBar,
  ProgressRing,
  SegmentedControl,
  SpotlightCard,
  cn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

type PreviewTab = "focus" | "tasks" | "momentum";
type TimerPresetKey = "pomodoro" | "deep" | "break";
type HorizonView = "Day" | "Week" | "Month";

const PREVIEW_TABS = [
  { value: "focus" as const, label: "Focus" },
  { value: "tasks" as const, label: "Tasks" },
  { value: "momentum" as const, label: "Momentum" },
];

const TIMER_PRESETS: Record<
  TimerPresetKey,
  { label: string; totalSeconds: number; tone: "accent" | "success" }
> = {
  pomodoro: {
    label: "25m",
    totalSeconds: 25 * 60,
    tone: "accent",
  },
  deep: {
    label: "50m",
    totalSeconds: 50 * 60,
    tone: "accent",
  },
  break: {
    label: "5m",
    totalSeconds: 5 * 60,
    tone: "success",
  },
};

interface PreviewTask {
  id: string;
  title: string;
  priority: "High" | "Medium" | "Low";
  tone: "danger" | "warning" | "neutral";
  done: boolean;
}

const INITIAL_PREVIEW_TASKS: PreviewTask[] = [
  {
    id: "t-1",
    title: "Draft product roadmap",
    priority: "High",
    tone: "danger",
    done: false,
  },
  {
    id: "t-2",
    title: "Morning deep-work sprint",
    priority: "Medium",
    tone: "warning",
    done: true,
  },
  {
    id: "t-3",
    title: "Plan tomorrow's top 3",
    priority: "Low",
    tone: "neutral",
    done: false,
  },
];

const PULSE_DATA = {
  current: [
    { day: "Mon", pct: 58, label: "1h 55m", tasks: 3 },
    { day: "Tue", pct: 80, label: "2h 40m", tasks: 4 },
    { day: "Wed", pct: 66, label: "2h 10m", tasks: 3 },
    { day: "Thu", pct: 94, label: "3h 10m", tasks: 5 },
    { day: "Fri", pct: 84, label: "2h 50m", tasks: 4 },
    { day: "Sat", pct: 42, label: "1h 25m", tasks: 2 },
    { day: "Sun", pct: 72, label: "2h 25m", tasks: 3 },
  ],
  previous: [
    { day: "Mon", pct: 46, label: "1h 30m", tasks: 2 },
    { day: "Tue", pct: 62, label: "2h 05m", tasks: 3 },
    { day: "Wed", pct: 54, label: "1h 50m", tasks: 2 },
    { day: "Thu", pct: 70, label: "2h 20m", tasks: 4 },
    { day: "Fri", pct: 68, label: "2h 15m", tasks: 3 },
    { day: "Sat", pct: 35, label: "1h 10m", tasks: 1 },
    { day: "Sun", pct: 52, label: "1h 45m", tasks: 2 },
  ],
} as const;

const HORIZON_PREVIEWS: Record<HorizonView, { slot: string; item: string }[]> = {
  Day: [
    { slot: "09:00", item: "Deep Focus Block" },
    { slot: "14:00", item: "Design Review" },
  ],
  Week: [
    { slot: "Tue", item: "3 Priority Tasks" },
    { slot: "Thu", item: "Milestone Check-in" },
  ],
  Month: [
    { slot: "Wk 2", item: "Launch Sprint" },
    { slot: "Wk 4", item: "Monthly Reflection" },
  ],
};

const BLOCKER_CHIPS = ["Notifications", "Social Feeds", "Meetings", "Open Tabs"] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    phase: "Plan",
    title: "Pick three priorities",
    detail: "Set clear daily intentions.",
  },
  {
    step: "02",
    phase: "Focus",
    title: "Start a calm timer",
    detail: "Work inside one quiet block.",
  },
  {
    step: "03",
    phase: "Grow",
    title: "Build your streak",
    detail: "Watch daily sessions compound.",
  },
] as const;

const FAQS = [
  {
    q: "Is QuietSpace free to start?",
    a: "Yes—create your personal workspace in seconds for free.",
  },
  {
    q: "What happens if I refresh mid-session?",
    a: "Your active timer picks right back up automatically.",
  },
  {
    q: "Does it support Dark Mode and mobile?",
    a: "Yes—switch Light, Dark, or System anytime on any screen.",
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

  // Interactive Focus Studio state
  const [preset, setPreset] = useState<TimerPresetKey>("pomodoro");
  const [secondsLeft, setSecondsLeft] = useState<number>(17 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);

  // Interactive Tasks state
  const [tasks, setTasks] = useState<PreviewTask[]>(INITIAL_PREVIEW_TASKS);
  const [draftTask, setDraftTask] = useState<string>("");

  // Interactive Momentum state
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
  const clampedProgress = Math.min(100, Math.max(6, progressPct || 6));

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
        tone: "danger",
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
    <SpotlightCard tilt aria-label="Workspace preview" className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "h-2.5 w-2.5 rounded-full transition-colors",
              isRunning ? "bg-status-success animate-pulse" : "bg-accent",
            )}
          />
          <span className="text-xs font-semibold text-ink-primary">Live Studio</span>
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
          <div className="flex flex-col items-center justify-between gap-5 rounded-2xl border border-line bg-subtle/50 px-4 py-5 text-center animate-fade-in sm:px-6">
            {/* Clean Preset Pills */}
            <div className="inline-flex rounded-xl border border-line bg-surface p-1 shadow-sm">
              {(Object.keys(TIMER_PRESETS) as TimerPresetKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectPreset(key)}
                  className={cn(
                    "rounded-lg px-3.5 py-1 text-xs font-semibold transition-all",
                    preset === key
                      ? "bg-accent text-white shadow-sm"
                      : "text-ink-secondary hover:text-ink-primary",
                  )}
                >
                  {TIMER_PRESETS[key].label}
                </button>
              ))}
            </div>

            {/* Circular Progress Ring + Concentric Pulse Waves */}
            <div className="relative my-1 flex items-center justify-center">
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute h-44 w-44 rounded-full border-2",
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
                    "pointer-events-none absolute h-44 w-44 rounded-full border",
                    activePreset.tone === "success"
                      ? "border-status-success/30"
                      : "border-accent/30",
                    "animate-pulse-ring",
                  )}
                />
              ) : null}

              <ProgressRing
                progress={clampedProgress}
                size={168}
                strokeWidth={7}
                tone={activePreset.tone}
              >
                <span className="font-mono text-3xl font-semibold tabular-nums tracking-tight text-ink-primary">
                  {formatClock(secondsLeft)}
                </span>
                {/* Calm Ambient Rhythm Wave */}
                <span
                  aria-hidden="true"
                  className="mt-2 flex h-3.5 items-end justify-center gap-1"
                >
                  {[0, 0.2, 0.4, 0.15, 0.35].map((delay, i) => (
                    <span
                      key={i}
                      style={{ animationDelay: `${delay}s` }}
                      className={cn(
                        "w-1 rounded-full transition-all",
                        activePreset.tone === "success" ? "bg-status-success" : "bg-accent",
                        isRunning ? "h-3.5 animate-eq-bar" : "h-1 opacity-40",
                      )}
                    />
                  ))}
                </span>
              </ProgressRing>
            </div>

            {/* Clean Two-Button Controls */}
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleTimer}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 active:scale-[0.98]",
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
                    <span>Start</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetTimer}
                aria-label="Reset demo timer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink-primary"
              >
                <RotateCcwIcon className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        ) : activeTab === "tasks" ? (
          <div className="space-y-3 animate-fade-in">
            <form onSubmit={handleAddPreviewTask} className="flex gap-2">
              <input
                type="text"
                value={draftTask}
                onChange={(e) => setDraftTask(e.target.value)}
                placeholder="Add a task..."
                aria-label="Add interactive preview task"
                className="h-9 flex-1 rounded-xl border border-line bg-subtle/50 px-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:bg-surface focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-accent px-3.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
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
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-subtle/45 px-3.5 py-2.5 text-left transition-all hover:border-accent/35 hover:bg-subtle"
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
                    <span
                      className={cn(
                        "truncate text-xs font-medium transition-colors",
                        item.done ? "line-through text-ink-muted" : "text-ink-primary",
                      )}
                    >
                      {item.title}
                    </span>
                  </div>
                  <Badge tone={item.done ? "success" : item.tone}>
                    {item.done ? "Done" : item.priority}
                  </Badge>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                  <TasksIcon className="h-3.5 w-3.5 text-accent-ink" />
                  Today ({completedTasksCount}/{tasks.length})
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
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                <AnalyticsIcon className="h-4 w-4 text-accent-ink" />
                7-Day Focus Pulse
              </span>

              <div className="inline-flex rounded-xl border border-line bg-subtle p-0.5 text-[11px]">
                {(["current", "previous"] as const).map((win) => (
                  <button
                    key={win}
                    type="button"
                    onClick={() => {
                      setPulseWindow(win);
                      setHasInteracted(true);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1 font-medium transition-colors",
                      pulseWindow === win
                        ? "bg-surface text-ink-primary shadow-sm"
                        : "text-ink-muted hover:text-ink-primary",
                    )}
                  >
                    {win === "current" ? "This Week" : "Last Week"}
                  </button>
                ))}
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
                    aria-label={`${bar.day}: ${bar.label}`}
                    className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
                  >
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={cn(
                          "w-full rounded-t-lg transition-all duration-500 ease-out",
                          isSelected
                            ? "bg-accent shadow-sm"
                            : "bg-accent/40 group-hover:bg-accent/75",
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

            <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
              <span className="font-mono font-semibold text-ink-primary">
                {activeDay.day} &middot; {activeDay.label}
              </span>
              <Badge tone="success">{activeDay.tasks} tasks done</Badge>
            </div>
          </div>
        )}
      </div>

      {hasInteracted ? (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-soft/80 px-3.5 py-2 text-xs animate-slide-up">
          <span className="font-medium text-ink-primary">Keep your real progress</span>
          <Link
            to={isAuthenticated ? "/focus" : "/register"}
            className="shrink-0 font-semibold text-accent-ink hover:underline"
          >
            {isAuthenticated ? "Open Studio →" : "Start free →"}
          </Link>
        </div>
      ) : null}
    </SpotlightCard>
  );
}

export function LandingPage() {
  useDocumentMeta({
    title: "QuietSpace — Calm Focus & Productivity Workspace",
    description:
      "Design your time. Protect your focus. Achieve more. Interactive Pomodoro studio, task planner, and daily momentum.",
    noindex: false,
  });

  const { isAuthenticated } = useAuth();
  const [zenPreview, setZenPreview] = useState(false);
  const [streakDays, setStreakDays] = useState(7);
  const [horizonView, setHorizonView] = useState<HorizonView>("Day");
  const [mutedBlockers, setMutedBlockers] = useState<string[]>(["Notifications"]);
  const [activeWorkflowIdx, setActiveWorkflowIdx] = useState<number>(1);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  function toggleBlockerChip(chip: string) {
    setMutedBlockers((prev) =>
      prev.includes(chip) ? prev.filter((item) => item !== chip) : [...prev, chip],
    );
  }

  return (
    <div className="relative z-10 min-h-screen overflow-x-hidden bg-transparent text-ink-primary">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium text-white"
      >
        Skip to content
      </a>

      <PublicHeader showSectionAnchors />

      <main
        id="landing-main"
        className="mx-auto max-w-6xl space-y-20 px-4 py-10 sm:space-y-24 sm:px-6 sm:py-14 lg:px-8"
      >
        {/* Minimal High-Impact Hero */}
        <section className="relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 space-y-6 lg:col-span-6 animate-slide-up">
            <Badge tone="accent" size="md" dot>
              Calm Focus Workspace
            </Badge>

            <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink-primary sm:text-5xl lg:text-[54px]">
              Design your time. Protect your focus. Achieve more.
            </h1>

            <p className="max-w-md text-base text-ink-secondary sm:text-lg">
              Deep work, clear priorities, and daily momentum.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isAuthenticated ? (
                <Link
                  to="/app"
                  className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover active:scale-[0.98]"
                >
                  Open Workspace
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-accent px-6 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover active:scale-[0.98]"
                  >
                    Start Focusing Today
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl border border-line bg-surface px-5 text-sm font-medium text-ink-primary shadow-sm transition-all hover:-translate-y-0.5 hover:border-line-strong hover:bg-subtle"
                  >
                    Sign in to Workspace
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <ProductPreviewShowcase isAuthenticated={isAuthenticated} />
          </div>
        </section>

        {/* Interactive Visual Bento Showcase */}
        <section id="features" aria-labelledby="features-heading" className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2
              id="features-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
            >
              Built for sustained deep work
            </h2>
            <span className="text-xs font-medium text-ink-muted">
              Hover &amp; click any card to interact
            </span>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Interactive Visual Card 1: Focus Sanctuary + Zen Toggle */}
            <SpotlightCard tilt className="lg:col-span-7">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-subtle">
                <img
                  src="/images/quietspace-sanctuary.jpg"
                  alt="Minimalist QuietSpace desk dial with glowing indigo focus ring and stacked priority task cards"
                  loading="lazy"
                  className={cn(
                    "h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.03]",
                    zenPreview && "brightness-[0.52] contrast-110 saturate-90",
                  )}
                />
                <div
                  className={cn(
                    "pointer-events-none absolute inset-0 transition-opacity duration-500",
                    zenPreview
                      ? "bg-indigo-950/35 opacity-100"
                      : "bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-100",
                  )}
                />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-ink-primary shadow-sm backdrop-blur-md animate-float-slow">
                    <FocusIcon className="h-3.5 w-3.5 text-accent-ink" />
                    {zenPreview ? "Zen Mode Active" : "Focus Sanctuary"}
                  </span>

                  <button
                    type="button"
                    onClick={() => setZenPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
                  >
                    {zenPreview ? (
                      <>
                        <SunIcon className="h-3.5 w-3.5 text-amber-300" />
                        <span>Lights On</span>
                      </>
                    ) : (
                      <>
                        <MoonIcon className="h-3.5 w-3.5 text-indigo-300" />
                        <span>Try Zen Mode</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                    Focus Studio
                  </h3>
                  <p className="mt-0.5 text-sm text-ink-secondary">
                    One click to enter distraction-free flow.
                  </p>
                </div>
                <Badge tone="accent">{zenPreview ? "Dimmed" : "Ambient"}</Badge>
              </div>
            </SpotlightCard>

            {/* Interactive Visual Card 2: Daily Rhythm + Interactive Streak */}
            <SpotlightCard tilt className="flex flex-col justify-between lg:col-span-5">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141722]">
                <img
                  src="/images/quietspace-rhythm.jpg"
                  alt="Isometric frosted indigo focus bars orbited by pulse rings and an emerald completion sphere"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2">
                  <span
                    style={{ animationDelay: "0.7s" }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-1 font-mono text-xs font-semibold text-white backdrop-blur-md animate-float-slow"
                  >
                    <FlameIcon className="h-3.5 w-3.5 text-emerald-400" />
                    {streakDays}-day streak
                  </span>

                  <button
                    type="button"
                    onClick={() => setStreakDays((d) => (d >= 14 ? 7 : d + 1))}
                    className="rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
                  >
                    +1 Day
                  </button>
                </div>
              </div>

              <div className="flex flex-1 items-center justify-between gap-4 p-5 sm:p-6">
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                    Daily Momentum
                  </h3>
                  <p className="mt-0.5 text-sm text-ink-secondary">
                    Watch small sessions compound every week.
                  </p>
                </div>
                <Badge tone="success">Streaks</Badge>
              </div>
            </SpotlightCard>

            {/* Interactive Card 3: Day / Week / Month Horizon Switcher */}
            <SpotlightCard tilt className="p-5 sm:p-6 lg:col-span-6">
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-ink-primary">
                      Flexible Horizon
                    </h3>
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      Switch views as your schedule evolves.
                    </p>
                  </div>
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink transition-transform duration-200 group-hover:scale-105">
                    <CalendarIcon className="h-5 w-5" />
                  </span>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-line bg-subtle/50 p-3">
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["Day", "Week", "Month"] as const).map((view) => (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setHorizonView(view)}
                        className={cn(
                          "rounded-xl py-1.5 font-mono text-xs font-semibold transition-all",
                          horizonView === view
                            ? "bg-accent text-white shadow-sm"
                            : "bg-surface text-ink-secondary hover:text-ink-primary",
                        )}
                      >
                        {view}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {HORIZON_PREVIEWS[horizonView].map((entry) => (
                      <div
                        key={entry.slot}
                        className="rounded-xl border border-line bg-surface px-3 py-2 text-xs animate-fade-in"
                      >
                        <span className="font-mono text-[11px] font-semibold text-accent-ink">
                          {entry.slot}
                        </span>
                        <p className="mt-0.5 truncate font-medium text-ink-primary">
                          {entry.item}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </SpotlightCard>

            {/* Interactive Card 4: Quiet the Noise Chip Toggles */}
            <SpotlightCard tilt className="p-5 sm:p-6 lg:col-span-6">
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-ink-primary">
                      Quiet the Noise
                    </h3>
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      Tap distractions to mute what breaks your flow.
                    </p>
                  </div>
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-ink transition-transform duration-200 group-hover:scale-105">
                    <SparkleCalmIcon className="h-5 w-5" />
                  </span>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-line bg-subtle/50 p-3">
                  <div className="flex flex-wrap gap-2">
                    {BLOCKER_CHIPS.map((chip) => {
                      const muted = mutedBlockers.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleBlockerChip(chip)}
                          aria-pressed={muted}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all active:scale-95",
                            muted
                              ? "bg-accent text-white shadow-sm"
                              : "border border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink-primary",
                          )}
                        >
                          {muted ? <CheckIcon className="h-3 w-3" /> : null}
                          <span>{chip}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] font-medium text-ink-muted">
                    {mutedBlockers.length === 0
                      ? "Tap any trigger above to track it"
                      : `${mutedBlockers.length} trigger${mutedBlockers.length > 1 ? "s" : ""} tracked during focus`}
                  </p>
                </div>
              </div>
            </SpotlightCard>
          </div>
        </section>

        {/* Interactive 3-Step Flow */}
        <section id="how-it-works" aria-labelledby="workflow-heading" className="space-y-6">
          <h2
            id="workflow-heading"
            className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
          >
            How QuietSpace works
          </h2>

          <div className="grid gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item, idx) => {
              const isSelected = activeWorkflowIdx === idx;
              return (
                <SpotlightCard
                  key={item.step}
                  tilt
                  onClick={() => setActiveWorkflowIdx(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveWorkflowIdx(idx);
                    }
                  }}
                  className={cn(
                    "cursor-pointer p-5 transition-all",
                    isSelected && "border-accent bg-accent-soft/35",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-xl font-mono text-xs font-semibold transition-colors",
                        isSelected
                          ? "bg-accent text-white"
                          : "border border-line bg-subtle text-ink-secondary",
                      )}
                    >
                      {item.step}
                    </span>
                    <Badge tone={isSelected ? "accent" : "neutral"}>{item.phase}</Badge>
                  </div>

                  <h3 className="mt-4 text-base font-semibold text-ink-primary">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-ink-secondary">{item.detail}</p>
                </SpotlightCard>
              );
            })}
          </div>
        </section>

        {/* Minimal 3-Question FAQ */}
        <section id="faq" aria-labelledby="faq-heading" className="space-y-5">
          <h2
            id="faq-heading"
            className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl"
          >
            Frequently Asked Questions
          </h2>

          <div className="glass-card divide-y divide-line/70 rounded-2xl">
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

        {/* Clean Single-Action Closing CTA */}
        <SpotlightCard
          aria-label="Get started"
          className="border-accent/25 bg-accent-soft px-6 py-10 text-center sm:px-12 sm:py-12"
        >
          <div className="mx-auto max-w-md space-y-4">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
              Ready to protect your focus?
            </h2>
            <div className="pt-1">
              <Link
                to={isAuthenticated ? "/app" : "/register"}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-7 text-sm font-medium text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-accent-hover active:scale-[0.98]"
              >
                {isAuthenticated ? "Open Workspace" : "Create Free Workspace"}
              </Link>
            </div>
          </div>
        </SpotlightCard>
      </main>

      <footer className="glass-chrome border-t border-line/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-7 text-xs text-ink-secondary sm:flex-row sm:px-6 lg:px-8">
          <QuietSpaceLogo />
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="transition-colors hover:text-ink-primary">
              Features
            </a>
            <Link to="/status" className="transition-colors hover:text-ink-primary">
              Status
            </Link>
            <Link to="/privacy" className="transition-colors hover:text-ink-primary">
              Privacy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-ink-primary">
              Terms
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
