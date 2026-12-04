import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { SettingsIcon, TasksIcon } from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import { Badge, Button, Card, FeedbackBanner, Input } from "../components/ui";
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
      <div className="space-y-6 animate-fade-in">
        <Card padding="lg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge tone="accent" dot>
              Authenticated Session &middot; Workspace
            </Badge>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/settings"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs sm:text-sm font-medium text-ink-primary transition-colors hover:bg-subtle"
              >
                <SettingsIcon className="h-4 w-4 text-ink-secondary" />
                <span>Full Settings</span>
              </Link>
              <Link
                to="/tasks"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs sm:text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
              >
                <TasksIcon className="h-4 w-4" />
                <span>Go to Tasks</span>
              </Link>
            </div>
          </div>

          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
            Signed in as {user?.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
            Your session is managed server-side in PostgreSQL via an HttpOnly cookie with
            CSRF and Origin protection.
          </p>

          <dl className="mt-6 grid gap-4 rounded-2xl border border-line bg-subtle/60 p-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-ink-muted">Email</dt>
              <dd className="mt-1 truncate text-sm font-semibold text-ink-primary">
                {user?.email}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted">Timezone</dt>
              <dd className="mt-1 text-sm font-semibold text-ink-primary">
                {user?.timezone}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted">Focus Preference</dt>
              <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink-primary">
                {user?.preferred_focus_minutes} min / {user?.preferred_break_minutes} min
              </dd>
            </div>
          </dl>
        </Card>

        <Card padding="lg">
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
            Change Password
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
            Updating your password revokes all older sessions and rotates your current
            cookie.
          </p>

          {passwordStatus ? (
            <FeedbackBanner
              tone={passwordStatus.type}
              message={passwordStatus.message}
              onDismiss={() => setPasswordStatus(null)}
              className="mt-4"
            />
          ) : null}

          <form
            onSubmit={handleSubmit(onChangePassword)}
            noValidate
            className="mt-5 max-w-md space-y-4"
          >
            <Input
              id="current-password"
              label="Current password"
              type="password"
              autoComplete="current-password"
              error={errors.currentPassword?.message}
              {...register("currentPassword")}
            />

            <Input
              id="new-password"
              label="New password"
              type="password"
              autoComplete="new-password"
              error={errors.newPassword?.message}
              {...register("newPassword")}
            />

            <Input
              id="confirm-new-password"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmNewPassword?.message}
              {...register("confirmNewPassword")}
            />

            <Button type="submit" variant="primary" loading={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update password"}
            </Button>
          </form>
        </Card>
      </div>
    </AppLayout>
  );
}
