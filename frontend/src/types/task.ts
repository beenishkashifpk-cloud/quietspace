export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";

export type TaskSortField =
  | "created_at"
  | "due_date"
  | "priority"
  | "updated_at"
  | "title";

export type SortOrder = "asc" | "desc";

export interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskListResponse {
  items: Task[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface TaskListParams {
  status?: TaskStatus;
  priority?: TaskPriority;
  overdue?: boolean;
  due_from?: string;
  due_to?: string;
  search?: string;
  sort_by?: TaskSortField;
  sort_order?: SortOrder;
  page?: number;
  page_size?: number;
}

export interface TaskCreatePayload {
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  due_date?: string | null;
}

export interface TaskUpdatePayload {
  title?: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  due_date?: string | null;
}
