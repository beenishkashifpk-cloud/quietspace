import { apiRequest } from "./apiClient";
import type {
  AnalyticsOverview,
  DailyAnalyticsResponse,
  DistractionAnalyticsResponse,
  MonthlyAnalyticsResponse,
  WeeklyAnalyticsResponse,
} from "../types/analytics";

export async function getAnalyticsOverview(): Promise<AnalyticsOverview> {
  return apiRequest<AnalyticsOverview>("/api/v1/analytics/overview", {
    method: "GET",
  });
}

export async function getDailyAnalytics(
  days = 14,
): Promise<DailyAnalyticsResponse> {
  return apiRequest<DailyAnalyticsResponse>(
    `/api/v1/analytics/daily?days=${encodeURIComponent(String(days))}`,
    { method: "GET" },
  );
}

export async function getWeeklyAnalytics(
  weeks = 8,
): Promise<WeeklyAnalyticsResponse> {
  return apiRequest<WeeklyAnalyticsResponse>(
    `/api/v1/analytics/weekly?weeks=${encodeURIComponent(String(weeks))}`,
    { method: "GET" },
  );
}

export async function getMonthlyAnalytics(
  months = 6,
): Promise<MonthlyAnalyticsResponse> {
  return apiRequest<MonthlyAnalyticsResponse>(
    `/api/v1/analytics/monthly?months=${encodeURIComponent(String(months))}`,
    { method: "GET" },
  );
}

export async function getDistractionAnalytics(
  days = 30,
): Promise<DistractionAnalyticsResponse> {
  return apiRequest<DistractionAnalyticsResponse>(
    `/api/v1/analytics/distractions?days=${encodeURIComponent(String(days))}`,
    { method: "GET" },
  );
}
