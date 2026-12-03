import { z } from "zod";

export const COMMON_TIMEZONES: readonly string[] = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

export function isValidIanaTimezone(timezone: string): boolean {
  const trimmed = timezone.trim();
  if (!trimmed) {
    return false;
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export const profileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be 100 characters or less."),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address."),
  currentPassword: z.string(),
  timezone: z
    .string()
    .trim()
    .min(1, "Timezone is required.")
    .refine(isValidIanaTimezone, "Enter a valid IANA timezone (e.g. America/New_York)."),
  preferredFocusMinutes: z
    .number({ error: "Enter a whole number from 1 to 180." })
    .int("Focus duration must be a whole number.")
    .min(1, "Focus duration must be at least 1 minute.")
    .max(180, "Focus duration cannot exceed 180 minutes."),
  preferredBreakMinutes: z
    .number({ error: "Enter a whole number from 1 to 60." })
    .int("Break duration must be a whole number.")
    .min(1, "Break duration must be at least 1 minute.")
    .max(60, "Break duration cannot exceed 60 minutes."),
});

export type ProfileUpdateFormValues = z.infer<typeof profileUpdateSchema>;

export const deleteAccountSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Current password is required to delete your account."),
  confirmText: z
    .string()
    .refine((val) => val.trim() === "DELETE", "Type DELETE to confirm permanent deletion."),
});

export type DeleteAccountFormValues = z.infer<typeof deleteAccountSchema>;
