export type GoalPeriodType = "daily" | "weekly" | "monthly";

export type GoalMetricType = "focus_minutes" | "tasks_completed" | "manual";

export type GoalStatus = "active" | "completed" | "archived";

export interface Goal {
  id: string;
  title: string;
  description: string | null;
  period_type: GoalPeriodType;
  metric_type: GoalMetricType;
  target_value: number;
  current_value: number;
  progress_percentage: number;
  is_expired: boolean;
  start_date: string;
  end_date: string;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface GoalListResponse {
  items: Goal[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface GoalListParams {
  status?: GoalStatus;
  period_type?: GoalPeriodType;
  page?: number;
  page_size?: number;
}

export interface GoalCreatePayload {
  title: string;
  description?: string | null;
  period_type: GoalPeriodType;
  metric_type: GoalMetricType;
  target_value: number;
  current_value?: number | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface GoalUpdatePayload {
  title?: string;
  description?: string | null;
  target_value?: number;
  current_value?: number;
  start_date?: string;
  end_date?: string;
  status?: GoalStatus;
}
