import type { DistractionCategory } from "./distraction";

export interface ProductiveHourWindow {
  hour_start: number;
  label: string;
  focus_seconds: number;
  session_count: number;
}

export interface TopDistractionInsight {
  category: DistractionCategory;
  count: number;
  share_percentage: number;
}

export interface WeekOverWeekComparison {
  current_week_seconds: number;
  previous_week_seconds: number;
  delta_seconds: number;
  percentage_change: number | null;
  is_current_week_partial: boolean;
  status: "insufficient_baseline" | "ahead" | "behind" | "matched";
}

export interface PlannedVsCompletedTasks {
  total_tasks: number;
  eligible_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  in_progress_tasks: number;
  cancelled_tasks: number;
}

export interface AnalyticsOverview {
  timezone: string;
  total_focus_seconds: number;
  total_focus_sessions: number;
  average_session_seconds: number;
  daily_focus_seconds: number;
  weekly_focus_seconds: number;
  monthly_focus_seconds: number;
  task_completion_rate: number;
  goal_completion_rate: number;
  active_goals_count: number;
  completed_goals_count: number;
  most_productive_hour_window: ProductiveHourWindow | null;
  most_common_distraction: TopDistractionInsight | null;
  focus_consistency_days: number;
  consistency_window_days: number;
  current_streak_days: number;
  week_over_week_comparison: WeekOverWeekComparison;
  planned_vs_completed_tasks: PlannedVsCompletedTasks;
}

export interface DailyAnalyticsPoint {
  date: string;
  focus_seconds: number;
  session_count: number;
  completed_tasks: number;
  distraction_count: number;
}

export interface DailyAnalyticsResponse {
  timezone: string;
  days: number;
  items: DailyAnalyticsPoint[];
}

export interface WeeklyAnalyticsPoint {
  week_start: string;
  week_end: string;
  focus_seconds: number;
  session_count: number;
  completed_tasks: number;
  distraction_count: number;
  is_partial: boolean;
}

export interface WeeklyAnalyticsResponse {
  timezone: string;
  weeks: number;
  items: WeeklyAnalyticsPoint[];
}

export interface MonthlyAnalyticsPoint {
  month_key: string;
  label: string;
  focus_seconds: number;
  session_count: number;
  completed_tasks: number;
  distraction_count: number;
  is_partial: boolean;
}

export interface MonthlyAnalyticsResponse {
  timezone: string;
  months: number;
  items: MonthlyAnalyticsPoint[];
}

export interface DistractionCategoryStat {
  category: DistractionCategory;
  count: number;
  percentage: number;
}

export interface DistractionDailyPoint {
  date: string;
  count: number;
}

export interface DistractionAnalyticsResponse {
  timezone: string;
  days: number;
  total_distractions: number;
  focus_sessions_in_window: number;
  distractions_per_session: number | null;
  categories: DistractionCategoryStat[];
  daily_trend: DistractionDailyPoint[];
}
