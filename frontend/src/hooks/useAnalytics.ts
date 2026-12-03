import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../services/apiClient";
import {
  getAnalyticsOverview,
  getDailyAnalytics,
  getDistractionAnalytics,
  getMonthlyAnalytics,
  getWeeklyAnalytics,
} from "../services/analyticsService";

export const ANALYTICS_QUERY_KEY = ["analytics"] as const;

function useAnalyticsQueryWithAuthRetry<T>(
  queryKey: readonly unknown[],
  queryFn: () => Promise<T>,
  enabled = true,
) {
  const { retryAuth } = useAuth();

  const query = useQuery({
    queryKey,
    queryFn,
    enabled,
    retry: false,
  });

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.statusCode === 401) {
      void retryAuth();
    }
  }, [query.error, retryAuth]);

  return query;
}

export function useAnalyticsOverviewQuery() {
  return useAnalyticsQueryWithAuthRetry(
    [...ANALYTICS_QUERY_KEY, "overview"],
    getAnalyticsOverview,
  );
}

export function useDailyAnalyticsQuery(days = 14, enabled = true) {
  return useAnalyticsQueryWithAuthRetry(
    [...ANALYTICS_QUERY_KEY, "daily", days],
    () => getDailyAnalytics(days),
    enabled,
  );
}

export function useWeeklyAnalyticsQuery(weeks = 8, enabled = true) {
  return useAnalyticsQueryWithAuthRetry(
    [...ANALYTICS_QUERY_KEY, "weekly", weeks],
    () => getWeeklyAnalytics(weeks),
    enabled,
  );
}

export function useMonthlyAnalyticsQuery(months = 6, enabled = true) {
  return useAnalyticsQueryWithAuthRetry(
    [...ANALYTICS_QUERY_KEY, "monthly", months],
    () => getMonthlyAnalytics(months),
    enabled,
  );
}

export function useDistractionAnalyticsQuery(days = 30, enabled = true) {
  return useAnalyticsQueryWithAuthRetry(
    [...ANALYTICS_QUERY_KEY, "distractions", days],
    () => getDistractionAnalytics(days),
    enabled,
  );
}
