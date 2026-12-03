import { apiRequest } from "./apiClient";
import type {
  Goal,
  GoalCreatePayload,
  GoalListParams,
  GoalListResponse,
  GoalUpdatePayload,
} from "../types/goal";

export function buildGoalQueryString(params: GoalListParams = {}): string {
  const query = new URLSearchParams();
  if (params.status) {
    query.set("status", params.status);
  }
  if (params.period_type) {
    query.set("period_type", params.period_type);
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

export async function listGoals(
  params: GoalListParams = {},
): Promise<GoalListResponse> {
  const qs = buildGoalQueryString(params);
  return apiRequest<GoalListResponse>(`/api/v1/goals${qs}`, {
    method: "GET",
  });
}

export async function createGoal(payload: GoalCreatePayload): Promise<Goal> {
  return apiRequest<Goal>("/api/v1/goals", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateGoal(
  goalId: string,
  payload: GoalUpdatePayload,
): Promise<Goal> {
  return apiRequest<Goal>(`/api/v1/goals/${encodeURIComponent(goalId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteGoal(goalId: string): Promise<void> {
  await apiRequest<void>(`/api/v1/goals/${encodeURIComponent(goalId)}`, {
    method: "DELETE",
  });
}
