import { z } from "zod";

export const MIN_CUSTOM_MINUTES = 1;
export const MAX_CUSTOM_MINUTES = 240;

export const focusCustomDurationSchema = z.object({
  customMinutes: z
    .number({ error: "Enter a number between 1 and 240 minutes." })
    .int("Duration must be a whole number of minutes.")
    .min(MIN_CUSTOM_MINUTES, "Duration must be at least 1 minute.")
    .max(MAX_CUSTOM_MINUTES, "Duration cannot exceed 240 minutes."),
});

export type FocusCustomDurationValues = z.infer<typeof focusCustomDurationSchema>;
