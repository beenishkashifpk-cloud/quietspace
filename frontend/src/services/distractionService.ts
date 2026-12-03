import { apiRequest } from "./apiClient";
import type {
  Distraction,
  DistractionCreatePayload,
  DistractionListParams,
  DistractionListResponse,
} from "../types/distraction";

export function buildDistractionQueryString(
  params: DistractionListParams = {},
): string {
  const query = new URLSearchParams();
  if (params.category) {
    query.set("category", params.category);
  }
  if (params.focus_session_id) {
    query.set("focus_session_id", params.focus_session_id);
  }
  if (params.date_from) {
    query.set("date_from", params.date_from);
  }
  if (params.date_to) {
    query.set("date_to", params.date_to);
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

export async function logSessionDistraction(
  sessionId: string,
  payload: DistractionCreatePayload,
): Promise<Distraction> {
  return apiRequest<Distraction>(
    `/api/v1/focus/${encodeURIComponent(sessionId)}/distractions`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function listDistractions(
  params: DistractionListParams = {},
): Promise<DistractionListResponse> {
  const qs = buildDistractionQueryString(params);
  return apiRequest<DistractionListResponse>(`/api/v1/distractions${qs}`, {
    method: "GET",
  });
}

export async function deleteDistraction(distractionId: string): Promise<void> {
  await apiRequest<void>(
    `/api/v1/distractions/${encodeURIComponent(distractionId)}`,
    { method: "DELETE" },
  );
}
