import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "../schemas/authSchemas";
import { ApiError } from "../services/apiClient";

export function AccountShellPage() {
  const { user, changePassword } = useAuth();
  const [passwordStatus, setPasswordStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onChangePassword = async (values: ChangePasswordFormValues) => {
    setPasswordStatus(null);
    try {
      await changePassword({
        current_password: values.currentPassword,
        new_password: values.newPassword,
      });
      reset();
      setPasswordStatus({
        type: "success",
        message: "Password updated and session rotated securely.",
      });
    } catch (err) {
      setPasswordStatus({
        type: "error",
        message:
          err instanceof ApiError
            ? err.message
            : "Could not update password. Please try again.",
      });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <section className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-canvas px-3 py-1 text-xs font-medium text-accent">
              Authenticated Session · Workspace
            </span>
            <Link
              to="/tasks"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
            >
              Go to Tasks
            </Link>
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            Signed in as {user?.name}
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Your session is managed by PostgreSQL via an HttpOnly cookie with CSRF
            protection. Manage your tasks in the Tasks workspace while additional
            productivity modules are added in upcoming slices.
          </p>

          <dl className="mt-6 grid gap-4 rounded-xl border border-black/10 bg-canvas p-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-ink-secondary">Email</dt>
              <dd className="mt-1 text-sm font-medium">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-secondary">Timezone</dt>
              <dd className="mt-1 text-sm font-medium">{user?.timezone}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-secondary">Focus Preference</dt>
              <dd className="mt-1 text-sm font-medium">
                {user?.preferred_focus_minutes} min / {user?.preferred_break_minutes} min
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight">Change Password</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Updating your password revokes all older sessions and rotates your current
            cookie.
          </p>

          {passwordStatus && (
            <div
              role={passwordStatus.type === "error" ? "alert" : "status"}
              className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                passwordStatus.type === "error"
                  ? "border-status-error/30 bg-status-error/5 text-status-error"
                  : "border-status-success/30 bg-status-success/5 text-status-success"
              }`}
            >
              {passwordStatus.message}
            </div>
          )}

          <form
            onSubmit={handleSubmit(onChangePassword)}
            noValidate
            className="mt-5 max-w-md space-y-4"
          >
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                {...register("currentPassword")}
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {errors.currentPassword && (
                <p role="alert" className="mt-1 text-xs text-status-error">
                  {errors.currentPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-password" className="block text-sm font-medium">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                {...register("newPassword")}
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {errors.newPassword && (
                <p role="alert" className="mt-1 text-xs text-status-error">
                  {errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="confirm-new-password" className="block text-sm font-medium">
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                {...register("confirmNewPassword")}
                className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {errors.confirmNewPassword && (
                <p role="alert" className="mt-1 text-xs text-status-error">
                  {errors.confirmNewPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-60"
            >
              {isSubmitting ? "Updating..." : "Update password"}
            </button>
          </form>
        </section>
      </div>
    </AppLayout>
  );
}
