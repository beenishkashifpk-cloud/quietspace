import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../services/apiClient";
import { deleteMyAccount, updateMyProfile } from "../services/userService";
import type {
  AuthResponse,
  DeleteAccountPayload,
  UpdateProfilePayload,
  User,
} from "../types/auth";

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<User, Error, UpdateProfilePayload>({
    mutationFn: (payload) => updateMyProfile(payload),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData<AuthResponse | null>(["auth", "me"], (prev) =>
        prev ? { ...prev, user: updatedUser } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: ["analytics"] });
      void queryClient.invalidateQueries({ queryKey: ["goals"] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}

export function useDeleteAccountMutation() {
  const queryClient = useQueryClient();
  const { retryAuth } = useAuth();

  return useMutation<void, Error, DeleteAccountPayload>({
    mutationFn: (payload) => deleteMyAccount(payload),
    onSuccess: () => {
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.statusCode === 401) {
        void retryAuth();
      }
    },
  });
}
