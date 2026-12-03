import { z } from "zod";

export const goalFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Goal title is required.")
      .max(255, "Goal title must be 255 characters or less."),
    description: z
      .string()
      .max(2000, "Description must be 2000 characters or less."),
    period_type: z.enum(["daily", "weekly", "monthly"]),
    metric_type: z.enum(["focus_minutes", "tasks_completed", "manual"]),
    target_value: z
      .number({ error: "Target must be a whole number." })
      .int("Target must be a whole number.")
      .min(1, "Target must be at least 1.")
      .max(100000, "Target cannot exceed 100,000."),
    current_value: z
      .number({ error: "Current value must be a whole number." })
      .int("Current value must be a whole number.")
      .min(0, "Current value cannot be negative.")
      .max(1000000, "Current value cannot exceed 1,000,000."),
    start_date: z.string(),
    end_date: z.string(),
    status: z.enum(["active", "completed", "archived"]),
  })
  .superRefine((values, ctx) => {
    if (
      values.start_date.trim() &&
      values.end_date.trim() &&
      values.end_date < values.start_date
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "End date cannot be earlier than start date.",
      });
    }
  });

export type GoalFormValues = z.infer<typeof goalFormSchema>;
