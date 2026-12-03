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
  completeFocusSession,
  deleteFocusSession,
  getActiveFocusSession,
  listFocusSessions,
  pauseFocusSession,
  resumeFocusSession,
  startFocusSession,
  stopFocusSession,
} from "../services/focusService";
import type {
  FocusSession,
  FocusSessionListParams,
  FocusSessionStartPayload,
} from "../types/focus";

export const ACTIVE_FOCUS_QUERY_KEY = ["focus", "active"] as const;
export const FOCUS_HISTORY_QUERY_KEY = ["focus", "sessions"] as const;

export function useActiveFocusQuery() {
  const { retryAuth } = useAuth();

  const query = useQuery({
    queryKey: ACTIVE_FOCUS_QUERY_KEY,
    queryFn: getActiveFocusSession,
    retry: false,
  });

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.statusCode === 401) {
      void retryAuth();
    }
  }, [query.error, retryAuth]);

  return query;
}

export function useFocusHistoryQuery(params: FocusSessionListParams) {
  const { retryAuth } = useAuth();

  const query = useQuery({
    queryKey: [...FOCUS_HISTORY_QUERY_KEY, params],
    queryFn: () => listFocusSessions(params),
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

function useFocusActionMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<FocusSession | void>,
  updateActiveCache: (
    queryClient: ReturnType<typeof useQueryClient>,
    result: FocusSession | void,
  ) => void,
) {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation({
    mutationFn,
    onSuccess: (result) => {
      updateActiveCache(queryClient, result);
      void queryClient.invalidateQueries({ queryKey: FOCUS_HISTORY_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useStartFocusMutation() {
  return useFocusActionMutation<FocusSessionStartPayload>(
    (payload) => startFocusSession(payload),
    (qc, session) => {
      if (session) {
        qc.setQueryData(ACTIVE_FOCUS_QUERY_KEY, session);
      }
    },
  );
}

export function usePauseFocusMutation() {
  return useFocusActionMutation<string>(
    (sessionId) => pauseFocusSession(sessionId),
    (qc, session) => {
      if (session) {
        qc.setQueryData(ACTIVE_FOCUS_QUERY_KEY, session);
      }
    },
  );
}

export function useResumeFocusMutation() {
  return useFocusActionMutation<string>(
    (sessionId) => resumeFocusSession(sessionId),
    (qc, session) => {
      if (session) {
        qc.setQueryData(ACTIVE_FOCUS_QUERY_KEY, session);
      }
    },
  );
}

export function useStopFocusMutation() {
  return useFocusActionMutation<string>(
    (sessionId) => stopFocusSession(sessionId),
    (qc) => {
      qc.setQueryData(ACTIVE_FOCUS_QUERY_KEY, null);
    },
  );
}

export function useCompleteFocusMutation() {
  return useFocusActionMutation<string>(
    (sessionId) => completeFocusSession(sessionId),
    (qc) => {
      qc.setQueryData(ACTIVE_FOCUS_QUERY_KEY, null);
    },
  );
}

export function useDeleteFocusMutation() {
  return useFocusActionMutation<string>(
    (sessionId) => deleteFocusSession(sessionId),
    () => {
      // Deletion is allowed only for finalized sessions; active cache unaffected.
    },
  );
}
