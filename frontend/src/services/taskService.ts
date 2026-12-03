import { apiRequest } from "./apiClient";
import type {
  Task,
  TaskCreatePayload,
  TaskListParams,
  TaskListResponse,
  TaskUpdatePayload,
} from "../types/task";

export function buildTaskQueryString(params: TaskListParams = {}): string {
  const query = new URLSearchParams();

  if (params.status) {
    query.set("status", params.status);
  }
  if (params.priority) {
    query.set("priority", params.priority);
  }
  if (typeof params.overdue === "boolean") {
    query.set("overdue", String(params.overdue));
  }
  if (params.due_from) {
    query.set("due_from", params.due_from);
  }
  if (params.due_to) {
    query.set("due_to", params.due_to);
  }
  if (params.search && params.search.trim().length > 0) {
    query.set("search", params.search.trim());
  }
  if (params.sort_by) {
    query.set("sort_by", params.sort_by);
  }
  if (params.sort_order) {
    query.set("sort_order", params.sort_order);
  }
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    query.set("page_size", String(params.page_size));
  }

  const encoded = query.toString();
  return encoded ? `?${encoded}` : "";
}

export async function listTasks(
  params: TaskListParams = {},
): Promise<TaskListResponse> {
  const qs = buildTaskQueryString(params);
  return apiRequest<TaskListResponse>(`/api/v1/tasks${qs}`, { method: "GET" });
}

export async function getTask(taskId: string): Promise<Task> {
  return apiRequest<Task>(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
    method: "GET",
  });
}

export async function createTask(payload: TaskCreatePayload): Promise<Task> {
  return apiRequest<Task>("/api/v1/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTask(
  taskId: string,
  payload: TaskUpdatePayload,
): Promise<Task> {
  return apiRequest<Task>(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteTask(taskId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
    method: "DELETE",
  });
}
