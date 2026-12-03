import { z } from "zod";

export const MAX_DISTRACTION_NOTE_LENGTH = 500;

export const distractionCreateSchema = z.object({
  category: z.enum([
    "phone",
    "social_media",
    "notifications",
    "noise",
    "other_people",
    "tiredness",
    "personal_interruption",
    "other",
  ]),
  note: z
    .string()
    .max(
      MAX_DISTRACTION_NOTE_LENGTH,
      "Note cannot exceed 500 characters.",
    ),
});

export type DistractionCreateFormValues = z.infer<typeof distractionCreateSchema>;
