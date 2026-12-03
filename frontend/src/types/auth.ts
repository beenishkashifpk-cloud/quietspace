export interface User {
  id: string;
  name: string;
  email: string;
  timezone: string;
  preferred_focus_minutes: number;
  preferred_break_minutes: number;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  csrf_token: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  timezone?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface MessageResponse {
  message: string;
}

export interface UpdateProfilePayload {
  name?: string;
  email?: string;
  current_password?: string;
  timezone?: string;
  preferred_focus_minutes?: number;
  preferred_break_minutes?: number;
}

export interface DeleteAccountPayload {
  current_password: string;
}
