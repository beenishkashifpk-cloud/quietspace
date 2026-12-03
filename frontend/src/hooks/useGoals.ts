import { useEffect } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../services/apiClient";
import {
  createGoal,
  deleteGoal,
  listGoals,
  updateGoal,
} from "../services/goalService";
import type {
  Goal,
  GoalCreatePayload,
  GoalListParams,
  GoalUpdatePayload,
} from "../types/goal";

export const GOALS_QUERY_KEY = ["goals"] as const;

export function useGoalsQuery(params: GoalListParams) {
  const { retryAuth } = useAuth();

  const query = useQuery({
    queryKey: [...GOALS_QUERY_KEY, params],
    queryFn: () => listGoals(params),
    placeholderData: keepPreviousData,
    retry: false,
  });

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.statusCode === 401) {
      void retryAuth();
    }
  }, [query.error, retryAuth]);

  return query;
}

export function useCreateGoalMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<Goal, Error, GoalCreatePayload>({
    mutationFn: (payload) => createGoal(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useUpdateGoalMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<
    Goal,
    Error,
    { goalId: string; payload: GoalUpdatePayload }
  >({
    mutationFn: ({ goalId, payload }) => updateGoal(goalId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useDeleteGoalMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<void, Error, string>({
    mutationFn: (goalId) => deleteGoal(goalId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: GOALS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}
