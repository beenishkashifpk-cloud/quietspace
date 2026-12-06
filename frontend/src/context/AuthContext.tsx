import { createContext, useContext, type ReactNode } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  changeAccountPassword,
  getCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
} from "../services/authService";
import { ApiError, setCsrfToken } from "../services/apiClient";
import type {
  AuthResponse,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  User,
} from "../types/auth";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isRefetching: boolean;
  isAuthenticated: boolean;
  isAuthError: boolean;
  authErrorMessage: string | null;
  retryAuth: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<AuthResponse>;
  register: (payload: RegisterPayload) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  changePassword: (payload: ChangePasswordPayload) => Promise<AuthResponse>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_QUERY_KEY = ["auth", "me"] as const;

function clearPrivateQueries(queryClient: QueryClient): void {
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== "auth",
  });
}

function formatAuthCheckError(err: unknown): string {
  if (err instanceof ApiError) {
    return `Unable to verify your session (server returned HTTP ${err.statusCode}).`;
  }
  return "Unable to reach the QuietSpace server. Check your connection or backend status and try again.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, isFetching, error, refetch } = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      try {
        return await getCurrentUser();
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 401) {
          setCsrfToken(null);
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const loginMutation = useMutation({
    mutationFn: loginAccount,
    onSuccess: (authData) => {
      clearPrivateQueries(queryClient);
      queryClient.setQueryData(AUTH_QUERY_KEY, authData);
    },
  });

  const registerMutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: (authData) => {
      clearPrivateQueries(queryClient);
      queryClient.setQueryData(AUTH_QUERY_KEY, authData);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: logoutAccount,
    onSuccess: () => {
      clearPrivateQueries(queryClient);
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: changeAccountPassword,
    onSuccess: (authData) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, authData);
    },
  });

  const value: AuthContextValue = {
    user: data?.user ?? null,
    isLoading,
    isRefetching: isFetching,
    isAuthenticated: Boolean(data?.user),
    isAuthError: isError,
    authErrorMessage: isError ? formatAuthCheckError(error) : null,
    retryAuth: async () => {
      await refetch();
    },
    login: (payload) => loginMutation.mutateAsync(payload),
    register: (payload) => registerMutation.mutateAsync(payload),
    logout: async () => {
      await logoutMutation.mutateAsync();
    },
    changePassword: (payload) => changePasswordMutation.mutateAsync(payload),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
