export type FocusSessionType = "focus" | "short_break" | "long_break";

export type FocusSessionStatus = "active" | "paused" | "completed" | "stopped";

export interface FocusSession {
  id: string;
  task_id: string | null;
  task_title: string | null;
  session_type: FocusSessionType;
  planned_duration: number;
  actual_duration: number;
  status: FocusSessionStatus;
  started_at: string;
  paused_at: string | null;
  total_paused_seconds: number;
  ended_at: string | null;
  created_at: string;
  updated_at: string;
  elapsed_seconds: number;
  remaining_seconds: number;
  is_expired: boolean;
  server_now: string;
}

export interface FocusSessionListResponse {
  items: FocusSession[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface FocusSessionStartPayload {
  session_type: FocusSessionType;
  planned_duration?: number;
  task_id?: string | null;
}

export interface FocusSessionListParams {
  status?: FocusSessionStatus;
  session_type?: FocusSessionType;
  task_id?: string;
  page?: number;
  page_size?: number;
}
