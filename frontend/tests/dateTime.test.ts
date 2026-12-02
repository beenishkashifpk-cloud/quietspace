import { describe, expect, it } from "vitest";
import {
  formatDisplayDateTime,
  isTaskOverdue,
  isValidLocalDateTimeInput,
  localInputToUtcIso,
  utcIsoToLocalInput,
} from "../src/utils/dateTime";

describe("dateTime utilities", () => {
  it("converts local datetime-local input to UTC ISO and back accurately", () => {
    const localInput = "2026-12-10T14:30";
    const expectedUtc = new Date(2026, 11, 10, 14, 30, 0, 0).toISOString();

    const utcIso = localInputToUtcIso(localInput);
    expect(utcIso).toBe(expectedUtc);
    expect(utcIso?.endsWith("Z")).toBe(true);

    // Round-trip back to browser-local datetime-local format.
    expect(utcIsoToLocalInput(utcIso)).toBe(localInput);
  });

  it("returns null when clearing due_date with empty input", () => {
    expect(localInputToUtcIso("")).toBeNull();
    expect(localInputToUtcIso("   ")).toBeNull();
    expect(utcIsoToLocalInput(null)).toBe("");
  });

  it("rejects malformed and calendar-rollover datetime inputs", () => {
    expect(isValidLocalDateTimeInput("not-a-date")).toBe(false);
    expect(isValidLocalDateTimeInput("2026-02-30T10:00")).toBe(false);
    expect(isValidLocalDateTimeInput("2026-12-10T25:00")).toBe(false);

    expect(() => localInputToUtcIso("2026-02-30T10:00")).toThrow(
      /valid calendar date/i,
    );
    expect(() => localInputToUtcIso("invalid")).toThrow(/valid date and time/i);
  });

  it("formats UTC ISO timestamps for local display and ignores invalid values", () => {
    const utcIso = "2026-12-10T14:30:00.000Z";
    const formatted = formatDisplayDateTime(utcIso);
    expect(formatted.length).toBeGreaterThan(0);
    expect(formatDisplayDateTime(null)).toBe("");
    expect(formatDisplayDateTime("invalid-date")).toBe("");
  });

  it("determines overdue state using due_date and active task statuses", () => {
    const now = Date.parse("2026-12-02T12:00:00.000Z");

    expect(
      isTaskOverdue(
        { due_date: "2026-12-02T11:00:00.000Z", status: "pending" },
        now,
      ),
    ).toBe(true);
    expect(
      isTaskOverdue(
        { due_date: "2026-12-02T11:00:00.000Z", status: "in_progress" },
        now,
      ),
    ).toBe(true);
    expect(
      isTaskOverdue(
        { due_date: "2026-12-02T11:00:00.000Z", status: "completed" },
        now,
      ),
    ).toBe(false);
    expect(
      isTaskOverdue(
        { due_date: "2026-12-02T11:00:00.000Z", status: "cancelled" },
        now,
      ),
    ).toBe(false);
    expect(
      isTaskOverdue(
        { due_date: "2026-12-02T13:00:00.000Z", status: "pending" },
        now,
      ),
    ).toBe(false);
    expect(isTaskOverdue({ due_date: null, status: "pending" }, now)).toBe(false);
  });
});
