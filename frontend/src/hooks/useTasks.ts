import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../services/apiClient";
import {
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from "../services/taskService";
import type {
  TaskCreatePayload,
  TaskListParams,
  TaskUpdatePayload,
} from "../types/task";

const TASKS_QUERY_KEY = ["tasks"] as const;

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function useTasksQuery(params: TaskListParams) {
  const { retryAuth } = useAuth();

  const query = useQuery({
    queryKey: [...TASKS_QUERY_KEY, params],
    queryFn: () => listTasks(params),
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

export function useCreateTaskMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation({
    mutationFn: (payload: TaskCreatePayload) => createTask(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useUpdateTaskMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation({
    mutationFn: ({
      taskId,
      payload,
    }: {
      taskId: string;
      payload: TaskUpdatePayload;
    }) => updateTask(taskId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useDeleteTaskMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}
