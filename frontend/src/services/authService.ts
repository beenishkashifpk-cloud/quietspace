import { apiRequest, setCsrfToken } from "./apiClient";
import type {
  AuthResponse,
  ChangePasswordPayload,
  LoginPayload,
  MessageResponse,
  RegisterPayload,
} from "../types/auth";

export async function getCurrentUser(): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/me", { method: "GET" });
  setCsrfToken(data.csrf_token);
  return data;
}

export async function registerAccount(payload: RegisterPayload): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setCsrfToken(data.csrf_token);
  return data;
}

export async function loginAccount(payload: LoginPayload): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setCsrfToken(data.csrf_token);
  return data;
}

export async function logoutAccount(): Promise<MessageResponse> {
  const data = await apiRequest<MessageResponse>("/api/v1/auth/logout", {
    method: "POST",
  });
  setCsrfToken(null);
  return data;
}

export async function changeAccountPassword(
  payload: ChangePasswordPayload,
): Promise<AuthResponse> {
  const data = await apiRequest<AuthResponse>("/api/v1/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setCsrfToken(data.csrf_token);
  return data;
}
