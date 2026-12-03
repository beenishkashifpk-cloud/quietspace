import { apiRequest, setCsrfToken } from "./apiClient";
import type {
  DeleteAccountPayload,
  UpdateProfilePayload,
  User,
} from "../types/auth";

export async function getMyProfile(): Promise<User> {
  return apiRequest<User>("/api/v1/users/me", { method: "GET" });
}

export async function updateMyProfile(
  payload: UpdateProfilePayload,
): Promise<User> {
  return apiRequest<User>("/api/v1/users/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteMyAccount(
  payload: DeleteAccountPayload,
): Promise<void> {
  await apiRequest<void>("/api/v1/users/me", {
    method: "DELETE",
    body: JSON.stringify(payload),
  });
  setCsrfToken(null);
}
