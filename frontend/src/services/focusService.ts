import { apiRequest } from "./apiClient";
import type {
  FocusSession,
  FocusSessionListParams,
  FocusSessionListResponse,
  FocusSessionStartPayload,
} from "../types/focus";

export function buildFocusHistoryQueryString(
  params: FocusSessionListParams = {},
): string {
  const query = new URLSearchParams();
  if (params.status) {
    query.set("status", params.status);
  }
  if (params.session_type) {
    query.set("session_type", params.session_type);
  }
  if (params.task_id) {
    query.set("task_id", params.task_id);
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

export async function getActiveFocusSession(): Promise<FocusSession | null> {
  return apiRequest<FocusSession | null>("/api/v1/focus/active", {
    method: "GET",
  });
}

export async function startFocusSession(
  payload: FocusSessionStartPayload,
): Promise<FocusSession> {
  return apiRequest<FocusSession>("/api/v1/focus/start", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function pauseFocusSession(sessionId: string): Promise<FocusSession> {
  return apiRequest<FocusSession>(
    `/api/v1/focus/${encodeURIComponent(sessionId)}/pause`,
    { method: "POST" },
  );
}

export async function resumeFocusSession(sessionId: string): Promise<FocusSession> {
  return apiRequest<FocusSession>(
    `/api/v1/focus/${encodeURIComponent(sessionId)}/resume`,
    { method: "POST" },
  );
}

export async function stopFocusSession(sessionId: string): Promise<FocusSession> {
  return apiRequest<FocusSession>(
    `/api/v1/focus/${encodeURIComponent(sessionId)}/stop`,
    { method: "POST" },
  );
}

export async function completeFocusSession(sessionId: string): Promise<FocusSession> {
  return apiRequest<FocusSession>(
    `/api/v1/focus/${encodeURIComponent(sessionId)}/complete`,
    { method: "POST" },
  );
}

export async function listFocusSessions(
  params: FocusSessionListParams = {},
): Promise<FocusSessionListResponse> {
  const qs = buildFocusHistoryQueryString(params);
  return apiRequest<FocusSessionListResponse>(`/api/v1/focus/sessions${qs}`, {
    method: "GET",
  });
}

export async function deleteFocusSession(sessionId: string): Promise<void> {
  await apiRequest<void>(
    `/api/v1/focus/sessions/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
  );
}
