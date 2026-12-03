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
  deleteDistraction,
  listDistractions,
  logSessionDistraction,
} from "../services/distractionService";
import type {
  Distraction,
  DistractionCreatePayload,
  DistractionListParams,
} from "../types/distraction";

export const DISTRACTIONS_QUERY_KEY = ["distractions"] as const;

export function useDistractionsQuery(params: DistractionListParams) {
  const { retryAuth } = useAuth();

  const query = useQuery({
    queryKey: [...DISTRACTIONS_QUERY_KEY, params],
    queryFn: () => listDistractions(params),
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

export function useLogDistractionMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<
    Distraction,
    Error,
    { sessionId: string; payload: DistractionCreatePayload }
  >({
    mutationFn: ({ sessionId, payload }) =>
      logSessionDistraction(sessionId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DISTRACTIONS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useDeleteDistractionMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<void, Error, string>({
    mutationFn: (distractionId) => deleteDistraction(distractionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DISTRACTIONS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}
