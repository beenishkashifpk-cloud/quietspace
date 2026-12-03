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

    return (
      <section
        aria-label="Active focus timer"
        className="rounded-xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
              {SESSION_TYPE_LABELS[activeSession.session_type]}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                isPaused
                  ? "bg-status-warning/15 text-status-warning"
                  : "bg-status-success/15 text-status-success"
              }`}
            >
              {isPaused ? "Paused" : "Active"}
            </span>
          </div>

          <span className="text-xs text-ink-secondary">
            Planned: {formatDurationLabel(activeSession.planned_duration)}
          </span>
        </div>

        <div className="my-8 text-center">
          <p
            data-testid="timer-countdown"
            className="font-mono text-5xl font-semibold tracking-tight text-ink-primary sm:text-6xl"
          >
            {formatCountdown(liveRemaining)}
          </p>

          {activeSession.task_title ? (
            <p className="mt-3 text-sm text-ink-secondary">
              Working on:{" "}
              <span className="font-medium text-ink-primary">
                {activeSession.task_title}
              </span>
            </p>
          ) : (
            <p className="mt-3 text-xs text-ink-secondary">No task linked</p>
          )}

          <div className="mx-auto mt-5 max-w-md">
            <div
              role="progressbar"
              aria-label="Session progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
              className="h-2 w-full overflow-hidden rounded-full bg-black/10"
            >
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {isExpired && !isPaused ? (
          <div
            role="status"
            className="mb-5 rounded-lg border border-accent/25 bg-accent/5 px-4 py-3 text-center text-xs text-ink-primary"
          >
            Session target reached (00:00). Finalizing session with server...
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-status-error/25 bg-status-error/10 px-4 py-3 text-sm text-status-error"
          >
            {actionError}
          </div>
        ) : null}

        {confirmingStop ? (
          <div
            role="alertdialog"
            aria-label="Confirm stop focus session"
            className="rounded-lg border border-status-warning/35 bg-status-warning/10 p-4"
          >
            <p className="text-sm font-medium text-ink-primary">
              Stop this session early?
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Your elapsed focus time so far will be saved to session history.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  onClearError();
                  void onStop(activeSession.id).then(() => {
                    setConfirmingStop(false);
                  });
                }}
                className="rounded-lg bg-status-error px-3.5 py-2 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isStopping ? "Stopping..." : "Confirm Stop"}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmingStop(false)}
                className="rounded-lg border border-black/15 bg-surface px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-black/5 disabled:opacity-60"
              >
                Keep Focusing
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {isPaused ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  onClearError();
                  void onResume(activeSession.id);
                }}
                className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isResuming ? "Resuming..." : "Resume"}
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  onClearError();
                  void onPause(activeSession.id);
                }}
                className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPausing ? "Pausing..." : "Pause"}
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onClearError();
                void onComplete(activeSession.id, { auto: false });
              }}
              className="rounded-lg border border-status-success/40 bg-status-success/10 px-4 py-2.5 text-sm font-medium text-status-success hover:bg-status-success/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCompleting ? "Completing..." : "Complete"}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onClearError();
                setConfirmingStop(true);
              }}
              className="rounded-lg border border-black/15 bg-surface px-4 py-2.5 text-sm font-medium text-ink-primary hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Stop
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Start focus timer"
      className="rounded-xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8"
    >
      {lastCompletedSession ? (
        <div
          role="status"
          className="mb-6 rounded-lg border border-status-success/30 bg-status-success/10 px-4 py-3 text-sm text-status-success"
        >
          {SESSION_TYPE_LABELS[lastCompletedSession.session_type]}{" "}
          {lastCompletedSession.status === "completed" ? "completed" : "stopped"} —{" "}
          {formatDurationLabel(lastCompletedSession.actual_duration)} recorded.
        </div>
      ) : null}

      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Timer presets">
        <button
          type="button"
          onClick={() => handlePresetSelect("focus")}
          aria-pressed={selectedPreset === "focus"}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            selectedPreset === "focus"
              ? "bg-accent text-white shadow-sm"
              : "border border-black/10 bg-canvas text-ink-primary hover:bg-black/5"
          }`}
        >
          Pomodoro ({preferredFocusMinutes}m)
        </button>
        <button
          type="button"
          onClick={() => handlePresetSelect("short_break")}
          aria-pressed={selectedPreset === "short_break"}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            selectedPreset === "short_break"
              ? "bg-accent text-white shadow-sm"
              : "border border-black/10 bg-canvas text-ink-primary hover:bg-black/5"
          }`}
        >
          Short Break ({preferredBreakMinutes}m)
        </button>
        <button
          type="button"
          onClick={() => handlePresetSelect("long_break")}
          aria-pressed={selectedPreset === "long_break"}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            selectedPreset === "long_break"
              ? "bg-accent text-white shadow-sm"
              : "border border-black/10 bg-canvas text-ink-primary hover:bg-black/5"
          }`}
        >
          Long Break (15m)
        </button>
        <button
          type="button"
          onClick={() => handlePresetSelect("custom")}
          aria-pressed={selectedPreset === "custom"}
          className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            selectedPreset === "custom"
              ? "bg-accent text-white shadow-sm"
              : "border border-black/10 bg-canvas text-ink-primary hover:bg-black/5"
          }`}
        >
          Custom
        </button>
      </div>

      <div className="my-7 text-center">
        <p
          data-testid="timer-preview"
          className="font-mono text-5xl font-semibold tracking-tight text-ink-primary sm:text-6xl"
        >
          {formatCountdown(previewDurationSeconds)}
        </p>
      </div>

      <div className="mx-auto max-w-md space-y-4">
        <div>
          <label
            htmlFor="focus-task-select"
            className="mb-1.5 block text-xs font-medium text-ink-secondary"
          >
            Link to Task (optional)
          </label>
          <select
            id="focus-task-select"
            value={selectedTaskId}
            disabled={tasksLoading || isBusy}
            onChange={(event) => setSelectedTaskId(event.target.value)}
            className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="">
              {tasksLoading ? "Loading tasks..." : "No task linked"}
            </option>
            {selectableTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title} ({task.status.replace("_", " ")})
              </option>
            ))}
          </select>
        </div>

        {actionError ? (
          <div
            role="alert"
            className="rounded-lg border border-status-error/25 bg-status-error/10 px-4 py-3 text-sm text-status-error"
          >
            {actionError}
          </div>
        ) : null}

        {selectedPreset === "custom" ? (
          <form onSubmit={handleCustomStart} noValidate className="space-y-3">
            <div>
              <label
                htmlFor="custom-duration-minutes"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Custom Focus Duration ({MIN_CUSTOM_MINUTES}–{MAX_CUSTOM_MINUTES} minutes)
              </label>
              <input
                id="custom-duration-minutes"
                type="number"
                min={MIN_CUSTOM_MINUTES}
                max={MAX_CUSTOM_MINUTES}
                step={1}
                {...register("customMinutes", { valueAsNumber: true })}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {errors.customMinutes ? (
                <p role="alert" className="mt-1.5 text-xs text-status-error">
                  {errors.customMinutes.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isStarting ? "Starting..." : "Start Custom Focus"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              void handlePresetStart();
            }}
            className="w-full rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isStarting ? "Starting..." : "Start Session"}
          </button>
        )}
      </div>
    </section>
  );
}

export function extractFocusErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return fallback;
}
