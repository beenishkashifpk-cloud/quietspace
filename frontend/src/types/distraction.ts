import type { FocusSessionType } from "./focus";

export type DistractionCategory =
  | "phone"
  | "social_media"
  | "notifications"
  | "noise"
  | "other_people"
  | "tiredness"
  | "personal_interruption"
  | "other";

export const DISTRACTION_CATEGORIES: readonly DistractionCategory[] = [
  "phone",
  "social_media",
  "notifications",
  "noise",
  "other_people",
  "tiredness",
  "personal_interruption",
  "other",
] as const;

export const DISTRACTION_CATEGORY_LABELS: Record<DistractionCategory, string> = {
  phone: "Phone",
  social_media: "Social Media",
  notifications: "Notifications",
  noise: "Noise",
  other_people: "Other People",
  tiredness: "Tiredness",
  personal_interruption: "Personal Interruption",
  other: "Other",
};

export interface Distraction {
  id: string;
  focus_session_id: string;
  session_type: FocusSessionType | null;
  task_title: string | null;
  category: DistractionCategory;
  note: string | null;
  logged_at: string;
  created_at: string;
}

export interface DistractionCategoryCount {
  category: DistractionCategory;
  count: number;
}

export interface DistractionListResponse {
  items: Distraction[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  category_counts: DistractionCategoryCount[];
}

export interface DistractionCreatePayload {
  category: DistractionCategory;
  note?: string | null;
}

export interface DistractionListParams {
  category?: DistractionCategory;
  focus_session_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}
