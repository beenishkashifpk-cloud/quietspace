import { z } from "zod";
import { isValidLocalDateTimeInput } from "../utils/dateTime";

export const TASK_PRIORITY_VALUES = ["low", "medium", "high", "urgent"] as const;
export const TASK_STATUS_VALUES = [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export const taskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(200, "Task title must not exceed 200 characters."),
  description: z
    .string()
    .max(2000, "Description must not exceed 2000 characters."),
  priority: z.enum(TASK_PRIORITY_VALUES),
  status: z.enum(TASK_STATUS_VALUES),
  dueDateLocal: z
    .string()
    .refine(
      (value) => isValidLocalDateTimeInput(value),
      "Enter a valid due date and time.",
    ),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;
