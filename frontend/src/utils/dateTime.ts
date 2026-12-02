import type { Task } from "../types/task";

const LOCAL_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function parseLocalDateTimeInput(localValue: string): Date | null {
  const trimmed = localValue.trim();
  if (!trimmed) {
    return null;
  }

  const match = LOCAL_DATETIME_REGEX.exec(trimmed);
  if (!match) {
    throw new Error("Enter a valid date and time.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  const date = new Date(year, month - 1, day, hour, minute, second, 0);

  // Reject impossible dates like 2026-02-30 that JS Date would roll over.
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getSeconds() !== second
  ) {
    throw new Error("Enter a valid calendar date and time.");
  }

  return date;
}

export function isValidLocalDateTimeInput(localValue: string): boolean {
  try {
    parseLocalDateTimeInput(localValue);
    return true;
  } catch {
    return false;
  }
}

export function localInputToUtcIso(localValue: string): string | null {
  const date = parseLocalDateTimeInput(localValue);
  return date ? date.toISOString() : null;
}

export function utcIsoToLocalInput(utcIso: string | null): string {
  if (!utcIso) {
    return "";
  }
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function formatDisplayDateTime(utcIso: string | null): string {
  if (!utcIso) {
    return "";
  }
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function isTaskOverdue(
  task: Pick<Task, "due_date" | "status">,
  nowMs: number = Date.now(),
): boolean {
  if (!task.due_date) {
    return false;
  }
  if (task.status !== "pending" && task.status !== "in_progress") {
    return false;
  }
  const dueMs = Date.parse(task.due_date);
  return !Number.isNaN(dueMs) && dueMs < nowMs;
}
