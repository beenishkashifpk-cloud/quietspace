import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  type FocusCustomDurationValues,
  MAX_CUSTOM_MINUTES,
  MIN_CUSTOM_MINUTES,
  focusCustomDurationSchema,
} from "../../schemas/focusSchemas";
import { ApiError } from "../../services/apiClient";
import type { FocusSession, FocusSessionType } from "../../types/focus";
import type { Task } from "../../types/task";
import {
  computeLiveRemainingSeconds,
  computeRemainingTargetMs,
  formatCountdown,
  formatDurationLabel,
} from "../../utils/focusTime";
import {
  CheckIcon,
  PauseIcon,
  PlayIcon,
  SparkleCalmIcon,
  StopIcon,
} from "../icons/Icons";
import { useZenMode } from "../layout/AppLayout";
import {
  Badge,
  Button,
  Card,
  FeedbackBanner,
  Input,
  ProgressBar,
  ProgressRing,
  Select,
  cn,
} from "../ui";

type TimerPreset = "focus" | "short_break" | "long_break" | "custom";

export interface FocusTimerCardProps {
  activeSession: FocusSession | null;
  tasks: Task[];
  tasksLoading: boolean;
  preferredFocusMinutes: number;
  preferredBreakMinutes: number;
  isStarting: boolean;
  isPausing: boolean;
  isResuming: boolean;
  isStopping: boolean;
  isCompleting: boolean;
  lastCompletedSession: FocusSession | null;
  onStart: (payload: {
    session_type: FocusSessionType;
    planned_duration?: number;
    task_id?: string | null;
  }) => Promise<void>;
  onPause: (sessionId: string) => Promise<void>;
  onResume: (sessionId: string) => Promise<void>;
  onStop: (sessionId: string) => Promise<void>;
  onComplete: (sessionId: string, options?: { auto?: boolean }) => Promise<void>;
  onResync: () => Promise<void>;
  actionError: string | null;
  onClearError: () => void;
}

const SESSION_TYPE_LABELS: Record<FocusSessionType, string> = {
  focus: "Focus Session",
  short_break: "Short Break",
  long_break: "Long Break",
};

export function FocusTimerCard({
  activeSession,
  tasks,
  tasksLoading,
  preferredFocusMinutes,
  preferredBreakMinutes,
  isStarting,
  isPausing,
  isResuming,
  isStopping,
  isCompleting,
  lastCompletedSession,
  onStart,
  onPause,
  onResume,
  onStop,
  onComplete,
  onResync,
  actionError,
  onClearError,
}: FocusTimerCardProps) {
  const { zenMode, setZenMode } = useZenMode();
  const [selectedPreset, setSelectedPreset] = useState<TimerPreset>("focus");
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [confirmingStop, setConfirmingStop] = useState(false);

  // Synchronize timer anchor explicitly against the current server session snapshot
  // so transitioning from null -> active never triggers auto-complete on stale 0s state.
  const sessionSignature = activeSession
    ? `${activeSession.id}:${activeSession.status}:${activeSession.remaining_seconds}:${activeSession.updated_at}`
    : null;

  const [timerSync, setTimerSync] = useState<{
    signature: string;
    targetEndMs: number | null;
    remaining: number;
  } | null>(() => {
    if (!activeSession || !sessionSignature) {
      return null;
    }
    return {
      signature: sessionSignature,
      targetEndMs:
        activeSession.status === "active"
          ? computeRemainingTargetMs(activeSession)
          : null,
      remaining: Math.max(0, activeSession.remaining_seconds),
    };
  });

  const isSyncCurrent =
    sessionSignature !== null && timerSync?.signature === sessionSignature;

  const liveRemaining = activeSession
    ? isSyncCurrent
      ? timerSync.remaining
      : Math.max(0, activeSession.remaining_seconds)
    : 0;

  // Guard against duplicate automatic completion calls for the same session ID
  const autoCompletedSessionIdRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FocusCustomDurationValues>({
    resolver: zodResolver(focusCustomDurationSchema),
    defaultValues: {
      customMinutes: 30,
    },
  });

  const watchedCustomMinutes = watch("customMinutes");

  // Re-anchor countdown whenever activeSession state changes from the server
  useEffect(() => {
    if (!activeSession || !sessionSignature) {
      setTimerSync(null);
      setConfirmingStop(false);
      autoCompletedSessionIdRef.current = null;
      return;
    }

    setTimerSync({
      signature: sessionSignature,
      targetEndMs:
        activeSession.status === "active"
          ? computeRemainingTargetMs(activeSession)
          : null,
      remaining: Math.max(0, activeSession.remaining_seconds),
    });
  }, [activeSession, sessionSignature]);

  // Exit zen mode automatically when session ends
  useEffect(() => {
    if (!activeSession && zenMode) {
      setZenMode(false);
    }
  }, [activeSession, zenMode, setZenMode]);

  // 250ms tick interval for active sessions (resilient to throttling via wall-clock target)
  useEffect(() => {
    if (
      !activeSession ||
      activeSession.status !== "active" ||
      !isSyncCurrent ||
      timerSync?.targetEndMs === null ||
      timerSync?.targetEndMs === undefined
    ) {
      return;
    }

    const activeTargetEndMs = timerSync.targetEndMs;
    const activeSig = sessionSignature;

    const updateTick = () => {
      const nextRemaining = computeLiveRemainingSeconds(
        activeSession,
        activeTargetEndMs,
      );
      setTimerSync((prev) =>
        prev && prev.signature === activeSig
          ? { ...prev, remaining: nextRemaining }
          : prev,
      );
    };

    updateTick();
    const timerId = window.setInterval(updateTick, 250);
    return () => window.clearInterval(timerId);
  }, [activeSession, isSyncCurrent, timerSync?.targetEndMs, sessionSignature]);

  // Re-synchronize with server whenever user returns to this browser tab
  useEffect(() => {
    if (!activeSession) {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void onResync();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [activeSession, onResync]);

  // Auto-complete exactly once when an active session hits 00:00 or recovers already expired
  useEffect(() => {
    if (!activeSession || activeSession.status !== "active") {
      return;
    }

    const reachedZero =
      activeSession.is_expired || (isSyncCurrent && liveRemaining <= 0);
    if (!reachedZero) {
      return;
    }

    if (autoCompletedSessionIdRef.current === activeSession.id) {
      return;
    }

    autoCompletedSessionIdRef.current = activeSession.id;
    void onComplete(activeSession.id, { auto: true });
  }, [activeSession, isSyncCurrent, liveRemaining, onComplete]);

  const selectableTasks = useMemo(
    () => tasks.filter((task) => task.status !== "cancelled"),
    [tasks],
  );

  const previewDurationSeconds = useMemo(() => {
    if (selectedPreset === "focus") {
      return preferredFocusMinutes * 60;
    }
    if (selectedPreset === "short_break") {
      return preferredBreakMinutes * 60;
    }
    if (selectedPreset === "long_break") {
      return 15 * 60;
    }
    if (
      typeof watchedCustomMinutes === "number" &&
      Number.isInteger(watchedCustomMinutes) &&
      watchedCustomMinutes >= MIN_CUSTOM_MINUTES &&
      watchedCustomMinutes <= MAX_CUSTOM_MINUTES
    ) {
      return watchedCustomMinutes * 60;
    }
    return 0;
  }, [
    selectedPreset,
    preferredFocusMinutes,
    preferredBreakMinutes,
    watchedCustomMinutes,
  ]);

  const isBusy =
    isStarting || isPausing || isResuming || isStopping || isCompleting;

  const progressPercent = useMemo(() => {
    if (!activeSession || activeSession.planned_duration <= 0) {
      return 0;
    }
    const elapsed = Math.max(0, activeSession.planned_duration - liveRemaining);
    return Math.min(100, Math.round((elapsed / activeSession.planned_duration) * 100));
  }, [activeSession, liveRemaining]);

  const handlePresetSelect = (preset: TimerPreset) => {
    onClearError();
    setSelectedPreset(preset);
  };

  const handlePresetStart = async () => {
    onClearError();
    const taskId = selectedTaskId || null;
    if (selectedPreset === "focus") {
      await onStart({
        session_type: "focus",
        task_id: taskId,
      });
      return;
    }
    if (selectedPreset === "short_break") {
      await onStart({
        session_type: "short_break",
        task_id: taskId,
      });
      return;
    }
    if (selectedPreset === "long_break") {
      await onStart({
        session_type: "long_break",
        task_id: taskId,
      });
    }
  };

  const handleCustomStart = handleSubmit(async (values) => {
    onClearError();
    await onStart({
      session_type: "focus",
      planned_duration: values.customMinutes * 60,
      task_id: selectedTaskId || null,
    });
  });

  if (activeSession) {
    const isPaused = activeSession.status === "paused";
    const isExpired =
      activeSession.is_expired || (isSyncCurrent && liveRemaining === 0);
    const ringTone = isPaused
      ? "warning"
      : activeSession.session_type === "focus"
        ? "accent"
        : "success";

    return (
      <section aria-label="Active focus timer">
        <Card padding="lg" className="relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={activeSession.session_type === "focus" ? "accent" : "success"}
                size="md"
              >
                {SESSION_TYPE_LABELS[activeSession.session_type]}
              </Badge>
              <Badge tone={isPaused ? "warning" : "success"} dot>
                {isPaused ? "Paused" : "Active"}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-muted">
                Planned: {formatDurationLabel(activeSession.planned_duration)}
              </span>
              <button
                type="button"
                aria-pressed={zenMode}
                onClick={() => setZenMode(!zenMode)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  zenMode
                    ? "border-accent/40 bg-accent-soft text-accent-ink"
                    : "border-line bg-subtle text-ink-secondary hover:text-ink-primary",
                )}
              >
                <SparkleCalmIcon className="h-3.5 w-3.5" />
                <span>{zenMode ? "Exit Zen" : "Zen Mode"}</span>
              </button>
            </div>
          </div>

          <div className="my-8 flex flex-col items-center text-center">
            <ProgressRing
              progress={progressPercent}
              size={228}
              strokeWidth={8}
              tone={ringTone}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                {isPaused ? "Session Paused" : "Remaining"}
              </span>
              <p
                data-testid="timer-countdown"
                className="mt-1 font-mono text-4xl font-semibold tracking-tight tabular-nums text-ink-primary sm:text-5xl"
              >
                {formatCountdown(liveRemaining)}
              </p>
              <span className="mt-1.5 font-mono text-xs tabular-nums text-ink-muted">
                {progressPercent}% elapsed
              </span>
            </ProgressRing>

            <div className="mt-6 w-full max-w-sm space-y-3">
              <div className="rounded-xl border border-line bg-subtle/60 px-4 py-2.5">
                {activeSession.task_title ? (
                  <p className="truncate text-xs sm:text-sm text-ink-secondary">
                    Working on:{" "}
                    <span className="font-semibold text-ink-primary">
                      {activeSession.task_title}
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-ink-muted">No task linked</p>
                )}
              </div>

              <ProgressBar
                value={progressPercent}
                max={100}
                size="sm"
                tone={ringTone}
                ariaLabel="Session progress"
              />
            </div>
          </div>

          {isExpired && !isPaused ? (
            <div
              role="status"
              className="mb-5 rounded-xl border border-accent/25 bg-accent-soft/60 px-4 py-3 text-center text-xs font-medium text-accent-ink"
            >
              Session target reached (00:00). Finalizing session with server...
            </div>
          ) : null}

          {actionError ? (
            <FeedbackBanner tone="error" message={actionError} className="mb-5" />
          ) : null}

          {confirmingStop ? (
            <div
              role="alertdialog"
              aria-label="Confirm stop focus session"
              className="rounded-2xl border border-status-warning/35 bg-status-warning-bg p-4 sm:p-5 animate-fade-in"
            >
              <p className="text-sm font-semibold text-ink-primary">
                Stop this session early?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Your elapsed focus time so far will be saved to session history (capped at
                planned duration).
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Button
                  variant="danger"
                  size="sm"
                  loading={isStopping}
                  disabled={isBusy}
                  onClick={() => {
                    onClearError();
                    void onStop(activeSession.id).then(() => {
                      setConfirmingStop(false);
                    });
                  }}
                >
                  {isStopping ? "Stopping..." : "Confirm Stop"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => setConfirmingStop(false)}
                >
                  Keep Focusing
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isPaused ? (
                <Button
                  variant="primary"
                  size="lg"
                  loading={isResuming}
                  disabled={isBusy}
                  leftIcon={<PlayIcon className="h-4 w-4" />}
                  onClick={() => {
                    onClearError();
                    void onResume(activeSession.id);
                  }}
                >
                  {isResuming ? "Resuming..." : "Resume"}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  loading={isPausing}
                  disabled={isBusy}
                  leftIcon={<PauseIcon className="h-4 w-4" />}
                  onClick={() => {
                    onClearError();
                    void onPause(activeSession.id);
                  }}
                >
                  {isPausing ? "Pausing..." : "Pause"}
                </Button>
              )}

              <Button
                variant="secondary"
                size="lg"
                loading={isCompleting}
                disabled={isBusy}
                leftIcon={<CheckIcon className="h-4 w-4 text-status-success" />}
                onClick={() => {
                  onClearError();
                  void onComplete(activeSession.id, { auto: false });
                }}
              >
                {isCompleting ? "Completing..." : "Complete"}
              </Button>

              <Button
                variant="ghost"
                size="lg"
                disabled={isBusy}
                leftIcon={<StopIcon className="h-4 w-4 text-status-danger" />}
                onClick={() => {
                  onClearError();
                  setConfirmingStop(true);
                }}
              >
                Stop
              </Button>
            </div>
          )}
        </Card>
      </section>
    );
  }

  const presetOptions: Array<{ id: TimerPreset; label: string }> = [
    { id: "focus", label: `Pomodoro (${preferredFocusMinutes}m)` },
    { id: "short_break", label: `Short Break (${preferredBreakMinutes}m)` },
    { id: "long_break", label: "Long Break (15m)" },
    { id: "custom", label: "Custom" },
  ];

  return (
    <section aria-label="Start focus timer">
      <Card padding="lg">
        {lastCompletedSession ? (
          <FeedbackBanner
            tone="success"
            message={`${SESSION_TYPE_LABELS[lastCompletedSession.session_type]} ${
              lastCompletedSession.status === "completed" ? "completed" : "stopped"
            } — ${formatDurationLabel(lastCompletedSession.actual_duration)} recorded.`}
            className="mb-6"
          />
        ) : null}

        <div
          className="flex flex-wrap justify-center gap-1.5 rounded-2xl border border-line bg-subtle p-1.5"
          role="group"
          aria-label="Timer presets"
        >
          {presetOptions.map((preset) => {
            const selected = selectedPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetSelect(preset.id)}
                aria-pressed={selected}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-150 sm:text-sm",
                  selected
                    ? "bg-surface text-ink-primary shadow-sm border border-line/80"
                    : "text-ink-secondary hover:text-ink-primary border border-transparent",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="my-8 flex justify-center text-center">
          <ProgressRing
            progress={100}
            size={212}
            strokeWidth={6}
            tone={
              selectedPreset === "short_break" || selectedPreset === "long_break"
                ? "success"
                : "accent"
            }
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Ready
            </span>
            <p
              data-testid="timer-preview"
              className="mt-1 font-mono text-4xl font-semibold tracking-tight tabular-nums text-ink-primary sm:text-5xl"
            >
              {formatCountdown(previewDurationSeconds)}
            </p>
            <span className="mt-1 text-xs text-ink-muted">
              {selectedPreset === "short_break" || selectedPreset === "long_break"
                ? "Recovery interval"
                : "Deep work block"}
            </span>
          </ProgressRing>
        </div>

        <div className="mx-auto max-w-md space-y-4">
          <Select
            id="focus-task-select"
            label="Link to Task (optional)"
            value={selectedTaskId}
            disabled={tasksLoading || isBusy}
            onChange={(event) => setSelectedTaskId(event.target.value)}
          >
            <option value="">
              {tasksLoading ? "Loading tasks..." : "No task linked"}
            </option>
            {selectableTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title} ({task.status.replace("_", " ")})
              </option>
            ))}
          </Select>

          {actionError ? (
            <FeedbackBanner tone="error" message={actionError} />
          ) : null}

          {selectedPreset === "custom" ? (
            <form onSubmit={handleCustomStart} noValidate className="space-y-4">
              <Input
                id="custom-duration-minutes"
                label={`Custom Focus Duration (${MIN_CUSTOM_MINUTES}–${MAX_CUSTOM_MINUTES} minutes)`}
                type="number"
                min={MIN_CUSTOM_MINUTES}
                max={MAX_CUSTOM_MINUTES}
                step={1}
                error={errors.customMinutes?.message}
                {...register("customMinutes", { valueAsNumber: true })}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={isStarting}
                disabled={isBusy}
                leftIcon={<PlayIcon className="h-4 w-4" />}
              >
                {isStarting ? "Starting..." : "Start Custom Focus"}
              </Button>
            </form>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={isStarting}
              disabled={isBusy}
              leftIcon={<PlayIcon className="h-4 w-4" />}
              onClick={() => {
                void handlePresetStart();
              }}
            >
              {isStarting ? "Starting..." : "Start Session"}
            </Button>
          )}
        </div>
      </Card>
    </section>
  );
}

export function extractFocusErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return fallback;
}
