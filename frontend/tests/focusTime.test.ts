import { describe, expect, it } from "vitest";
import {
  MAX_CUSTOM_MINUTES,
  MIN_CUSTOM_MINUTES,
  focusCustomDurationSchema,
} from "../src/schemas/focusSchemas";
import { buildFocusHistoryQueryString } from "../src/services/focusService";
import {
  computeLiveRemainingSeconds,
  computeRemainingTargetMs,
  formatCountdown,
  formatDurationLabel,
} from "../src/utils/focusTime";

describe("focusTime utilities", () => {
  it("anchors remaining_seconds to response timestamp against clock skew", () => {
    const anchoredAt = 1_700_000_000_000;
    const targetEnd = computeRemainingTargetMs({ remaining_seconds: 1500 }, anchoredAt);

    expect(targetEnd).toBe(anchoredAt + 1_500_000);
    expect(
      computeLiveRemainingSeconds(
        { status: "active", remaining_seconds: 1500 },
        targetEnd,
        anchoredAt + 5_000,
      ),
    ).toBe(1495);
  });

  it("freezes countdown for paused sessions regardless of elapsed wall clock", () => {
    const anchoredAt = 1_700_000_000_000;
    const targetEnd = computeRemainingTargetMs({ remaining_seconds: 900 }, anchoredAt);

    expect(
      computeLiveRemainingSeconds(
        { status: "paused", remaining_seconds: 900 },
        targetEnd,
        anchoredAt + 120_000,
      ),
    ).toBe(900);
  });

  it("clamps expired or finalized countdowns to zero", () => {
    const anchoredAt = 1_700_000_000_000;
    const targetEnd = computeRemainingTargetMs({ remaining_seconds: 10 }, anchoredAt);

    expect(
      computeLiveRemainingSeconds(
        { status: "active", remaining_seconds: 10 },
        targetEnd,
        anchoredAt + 25_000,
      ),
    ).toBe(0);
    expect(
      computeLiveRemainingSeconds(
        { status: "completed", remaining_seconds: 0 },
        targetEnd,
        anchoredAt,
      ),
    ).toBe(0);
    expect(computeLiveRemainingSeconds(null, null, anchoredAt)).toBe(0);
  });

  it("formats MM:SS and HH:MM:SS countdowns cleanly", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-5)).toBe("00:00");
    expect(formatCountdown(65)).toBe("01:05");
    expect(formatCountdown(1500)).toBe("25:00");
    expect(formatCountdown(3661)).toBe("01:01:01");
  });

  it("formats human-readable duration labels", () => {
    expect(formatDurationLabel(45)).toBe("45s");
    expect(formatDurationLabel(1500)).toBe("25m");
    expect(formatDurationLabel(1520)).toBe("25m 20s");
  });
});

describe("focusCustomDurationSchema and query builder", () => {
  it("validates 1 to 240 whole minutes", () => {
    expect(focusCustomDurationSchema.safeParse({ customMinutes: MIN_CUSTOM_MINUTES }).success).toBe(true);
    expect(focusCustomDurationSchema.safeParse({ customMinutes: MAX_CUSTOM_MINUTES }).success).toBe(true);
    expect(focusCustomDurationSchema.safeParse({ customMinutes: 0 }).success).toBe(false);
    expect(focusCustomDurationSchema.safeParse({ customMinutes: 241 }).success).toBe(false);
    expect(focusCustomDurationSchema.safeParse({ customMinutes: 12.5 }).success).toBe(false);
  });

  it("serializes focus history query parameters cleanly", () => {
    expect(buildFocusHistoryQueryString({})).toBe("");
    expect(
      buildFocusHistoryQueryString({
        status: "completed",
        session_type: "focus",
        task_id: "task-123",
        page: 2,
        page_size: 10,
      }),
    ).toBe("?status=completed&session_type=focus&task_id=task-123&page=2&page_size=10");
  });
});
