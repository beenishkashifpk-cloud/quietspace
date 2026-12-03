import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import { useDeleteAccountMutation, useUpdateProfileMutation } from "../hooks/useUser";
import {
  type ChangePasswordFormValues,
  changePasswordSchema,
} from "../schemas/authSchemas";
import {
  COMMON_TIMEZONES,
  type DeleteAccountFormValues,
  type ProfileUpdateFormValues,
  deleteAccountSchema,
  profileUpdateSchema,
} from "../schemas/userSchemas";
import { ApiError } from "../services/apiClient";

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, changePassword } = useAuth();
  const updateProfileMutation = useUpdateProfileMutation();
  const deleteAccountMutation = useDeleteAccountMutation();

  const [profileStatus, setProfileStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const profileForm = useForm<ProfileUpdateFormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      name: user?.name ?? "",
      email: user?.email ?? "",
      currentPassword: "",
      timezone: user?.timezone ?? "UTC",
      preferredFocusMinutes: user?.preferred_focus_minutes ?? 25,
      preferredBreakMinutes: user?.preferred_break_minutes ?? 5,
    },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        name: user.name,
        email: user.email,
        currentPassword: "",
        timezone: user.timezone,
        preferredFocusMinutes: user.preferred_focus_minutes,
        preferredBreakMinutes: user.preferred_break_minutes,
      });
    }
  }, [user, profileForm]);

  const passwordForm = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const deleteForm = useForm<DeleteAccountFormValues>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: {
      currentPassword: "",
      confirmText: "",
    },
  });

  const watchedEmail = profileForm.watch("email");
  const isEmailChanged =
    watchedEmail.trim().toLowerCase() !== (user?.email ?? "").toLowerCase();

  const handleProfileSubmit = profileForm.handleSubmit(async (values) => {
    setProfileStatus(null);
    const trimmedEmail = values.email.trim().toLowerCase();
    const emailChanged = trimmedEmail !== (user?.email ?? "").toLowerCase();

    if (emailChanged && !values.currentPassword.trim()) {
      profileForm.setError("currentPassword", {
        type: "manual",
        message: "Current password is required to change your email address.",
      });
      return;
    }

    try {
      await updateProfileMutation.mutateAsync({
        name: values.name.trim(),
        timezone: values.timezone.trim(),
        preferred_focus_minutes: values.preferredFocusMinutes,
        preferred_break_minutes: values.preferredBreakMinutes,
        ...(emailChanged
          ? {
              email: trimmedEmail,
              current_password: values.currentPassword,
            }
          : {}),
      });
      setProfileStatus({
        type: "success",
        message: "Profile and preferences saved.",
      });
    } catch (err) {
      setProfileStatus({
        type: "error",
        message:
          err instanceof ApiError
            ? err.message
            : "Could not update profile settings.",
      });
    }
  });

  const handleUseBrowserTimezone = () => {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved) {
      profileForm.setValue("timezone", resolved, { shouldValidate: true });
    }
  };

  const handlePasswordSubmit = passwordForm.handleSubmit(async (values) => {
    setPasswordStatus(null);
    try {
      await changePassword({
        current_password: values.currentPassword,
        new_password: values.newPassword,
      });
      passwordForm.reset();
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
  });

  const handleDeleteAccount = deleteForm.handleSubmit(async (values) => {
    setDeleteError(null);
    try {
      await deleteAccountMutation.mutateAsync({
        current_password: values.currentPassword,
      });
      navigate("/login", { replace: true });
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : "Unable to delete account. Please verify your password.",
      );
    }
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
            Settings
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage your profile, IANA timezone, focus defaults, password, and account
            lifecycle.
          </p>
        </div>

        <section
          aria-label="Profile and focus preferences"
          className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8"
        >
          <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
            Profile &amp; Preferences
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Updating your timezone shifts how Goals and Focus Intelligence group days,
            weeks, and months.
          </p>

          <form onSubmit={handleProfileSubmit} noValidate className="mt-5 space-y-4">
            {profileStatus ? (
              <div
                role={profileStatus.type === "error" ? "alert" : "status"}
                className={`rounded-lg border px-4 py-3 text-sm ${
                  profileStatus.type === "error"
                    ? "border-status-error/30 bg-status-error/10 text-status-error"
                    : "border-status-success/30 bg-status-success/10 text-status-success"
                }`}
              >
                {profileStatus.message}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-name"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Full name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  {...profileForm.register("name")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                {profileForm.formState.errors.name ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {profileForm.formState.errors.name.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="settings-email"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Email address
                </label>
                <input
                  id="settings-email"
                  type="email"
                  {...profileForm.register("email")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                {profileForm.formState.errors.email ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {profileForm.formState.errors.email.message}
                  </p>
                ) : null}
              </div>
            </div>

            {isEmailChanged ? (
              <div>
                <label
                  htmlFor="settings-email-password"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Current password (required to change email)
                </label>
                <input
                  id="settings-email-password"
                  type="password"
                  autoComplete="current-password"
                  {...profileForm.register("currentPassword")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                {profileForm.formState.errors.currentPassword ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {profileForm.formState.errors.currentPassword.message}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="settings-timezone"
                  className="block text-xs font-medium text-ink-secondary"
                >
                  IANA Timezone
                </label>
                <button
                  type="button"
                  onClick={handleUseBrowserTimezone}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Use device timezone
                </button>
              </div>
              <input
                id="settings-timezone"
                type="text"
                list="quietspace-iana-timezones"
                {...profileForm.register("timezone")}
                className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <datalist id="quietspace-iana-timezones">
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz} />
                ))}
              </datalist>
              {profileForm.formState.errors.timezone ? (
                <p role="alert" className="mt-1 text-xs text-status-error">
                  {profileForm.formState.errors.timezone.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-focus-minutes"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Default Focus Duration (1–180 min)
                </label>
                <input
                  id="settings-focus-minutes"
                  type="number"
                  min={1}
                  max={180}
                  {...profileForm.register("preferredFocusMinutes", {
                    valueAsNumber: true,
                  })}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                {profileForm.formState.errors.preferredFocusMinutes ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {profileForm.formState.errors.preferredFocusMinutes.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="settings-break-minutes"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Default Short Break Duration (1–60 min)
                </label>
                <input
                  id="settings-break-minutes"
                  type="number"
                  min={1}
                  max={60}
                  {...profileForm.register("preferredBreakMinutes", {
                    valueAsNumber: true,
                  })}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                {profileForm.formState.errors.preferredBreakMinutes ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {profileForm.formState.errors.preferredBreakMinutes.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={updateProfileMutation.isPending}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-accent-hover disabled:opacity-60"
              >
                {updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>
        </section>

        <section
          aria-label="Change password"
          className="rounded-2xl border border-black/10 bg-surface p-6 shadow-sm sm:p-8"
        >
          <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
            Change Password
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Changing your password rotates your active cookie and revokes all older
            sessions.
          </p>

          <form onSubmit={handlePasswordSubmit} noValidate className="mt-5 space-y-4">
            {passwordStatus ? (
              <div
                role={passwordStatus.type === "error" ? "alert" : "status"}
                className={`rounded-lg border px-4 py-3 text-sm ${
                  passwordStatus.type === "error"
                    ? "border-status-error/30 bg-status-error/10 text-status-error"
                    : "border-status-success/30 bg-status-success/10 text-status-success"
                }`}
              >
                {passwordStatus.message}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="settings-current-pw"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Current password
                </label>
                <input
                  id="settings-current-pw"
                  type="password"
                  autoComplete="current-password"
                  {...passwordForm.register("currentPassword")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary"
                />
                {passwordForm.formState.errors.currentPassword ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {passwordForm.formState.errors.currentPassword.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="settings-new-pw"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  New password
                </label>
                <input
                  id="settings-new-pw"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register("newPassword")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary"
                />
                {passwordForm.formState.errors.newPassword ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {passwordForm.formState.errors.newPassword.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="settings-confirm-pw"
                  className="mb-1.5 block text-xs font-medium text-ink-secondary"
                >
                  Confirm new password
                </label>
                <input
                  id="settings-confirm-pw"
                  type="password"
                  autoComplete="new-password"
                  {...passwordForm.register("confirmNewPassword")}
                  className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary"
                />
                {passwordForm.formState.errors.confirmNewPassword ? (
                  <p role="alert" className="mt-1 text-xs text-status-error">
                    {passwordForm.formState.errors.confirmNewPassword.message}
                  </p>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={passwordForm.formState.isSubmitting}
              className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary hover:bg-canvas disabled:opacity-60"
            >
              {passwordForm.formState.isSubmitting ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>

        <section
          aria-label="Delete account"
          className="rounded-2xl border border-status-error/30 bg-surface p-6 shadow-sm sm:p-8"
        >
          <h2 className="text-lg font-semibold tracking-tight text-status-error">
            Danger Zone
          </h2>
          <p className="mt-1 text-xs text-ink-secondary">
            Permanently delete your account, tasks, focus sessions, distractions, and goals.
            This cannot be undone.
          </p>

          {!isDeleteOpen ? (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                deleteForm.reset();
                setIsDeleteOpen(true);
              }}
              className="mt-4 rounded-lg border border-status-error/40 bg-status-error/10 px-4 py-2 text-sm font-medium text-status-error hover:bg-status-error/15"
            >
              Delete Account
            </button>
          ) : (
            <form
              onSubmit={handleDeleteAccount}
              noValidate
              className="mt-4 space-y-4 rounded-xl border border-status-error/30 bg-status-error/5 p-4"
            >
              {deleteError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-status-error/35 bg-surface px-3 py-2 text-xs text-status-error"
                >
                  {deleteError}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="delete-account-password"
                    className="mb-1.5 block text-xs font-medium text-ink-primary"
                  >
                    Enter your current password
                  </label>
                  <input
                    id="delete-account-password"
                    type="password"
                    autoComplete="current-password"
                    {...deleteForm.register("currentPassword")}
                    className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary"
                  />
                  {deleteForm.formState.errors.currentPassword ? (
                    <p role="alert" className="mt-1 text-xs text-status-error">
                      {deleteForm.formState.errors.currentPassword.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="delete-account-confirm"
                    className="mb-1.5 block text-xs font-medium text-ink-primary"
                  >
                    Type DELETE to confirm
                  </label>
                  <input
                    id="delete-account-confirm"
                    type="text"
                    placeholder="DELETE"
                    {...deleteForm.register("confirmText")}
                    className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary"
                  />
                  {deleteForm.formState.errors.confirmText ? (
                    <p role="alert" className="mt-1 text-xs text-status-error">
                      {deleteForm.formState.errors.confirmText.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={deleteAccountMutation.isPending}
                  className="rounded-lg bg-status-error px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
                >
                  {deleteAccountMutation.isPending
                    ? "Deleting Account..."
                    : "Confirm Permanent Deletion"}
                </button>
                <button
                  type="button"
                  disabled={deleteAccountMutation.isPending}
                  onClick={() => setIsDeleteOpen(false)}
                  className="rounded-lg border border-black/15 bg-surface px-4 py-2 text-sm font-medium text-ink-primary hover:bg-canvas"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
