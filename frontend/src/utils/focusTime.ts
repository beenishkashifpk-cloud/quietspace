import type { FocusSession } from "../types/focus";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Anchor an active session's remaining_seconds to the local monotonic/epoch clock
 * at response time so browser clock skew and tab throttling never drift countdowns.
 */
export function computeRemainingTargetMs(
  session: Pick<FocusSession, "remaining_seconds">,
  anchoredAtMs: number = Date.now(),
): number {
  return anchoredAtMs + Math.max(0, session.remaining_seconds) * 1000;
}

export function computeLiveRemainingSeconds(
  session: Pick<FocusSession, "status" | "remaining_seconds"> | null,
  targetEndMs: number | null,
  nowMs: number = Date.now(),
): number {
  if (!session) {
    return 0;
  }
  if (session.status === "paused") {
    return Math.max(0, session.remaining_seconds);
  }
  if (session.status !== "active") {
    return 0;
  }
  if (targetEndMs === null) {
    return Math.max(0, session.remaining_seconds);
  }
  return Math.max(0, Math.ceil((targetEndMs - nowMs) / 1000));
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  if (seconds === 0) {
    return `${minutes}m`;
  }
  return `${minutes}m ${seconds}s`;
}

export function formatHoursMinutes(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.round(safe / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}
