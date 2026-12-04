import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import {
  AlertCircleIcon,
  CheckIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from "../components/icons/Icons";
import { AppLayout } from "../components/layout/AppLayout";
import {
  Badge,
  Button,
  Card,
  FeedbackBanner,
  FieldError,
  Input,
  cn,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { type ThemePreference, useTheme } from "../context/ThemeContext";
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

const APPEARANCE_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  description: string;
}> = [
  {
    value: "light",
    label: "Light",
    description: "Warm ivory canvas with crisp ink contrast",
  },
  {
    value: "dark",
    label: "Dark",
    description: "Deep slate-navy surfaces built for low glare",
  },
  {
    value: "system",
    label: "System",
    description: "Follows your operating system appearance",
  },
];

function ThemePreviewSwatch({ mode }: { mode: ThemePreference }) {
  if (mode === "light") {
    return (
      <div
        aria-hidden="true"
        className="mb-3 flex h-16 w-full flex-col justify-between rounded-xl border border-[#E4E2DA] bg-[#F8F7F3] p-2.5"
      >
        <div className="flex items-center justify-between">
          <span className="h-2 w-12 rounded bg-[#191A1F]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#5B4CE2]" />
        </div>
        <div className="rounded-md border border-[#E4E2DA] bg-white p-1.5">
          <div className="h-1.5 w-3/4 rounded bg-[#5E626E]/55" />
        </div>
      </div>
    );
  }

  if (mode === "dark") {
    return (
      <div
        aria-hidden="true"
        className="mb-3 flex h-16 w-full flex-col justify-between rounded-xl border border-[#252A38] bg-[#0E1015] p-2.5"
      >
        <div className="flex items-center justify-between">
          <span className="h-2 w-12 rounded bg-[#F2F3F7]/85" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#6658E3]" />
        </div>
        <div className="rounded-md border border-[#252A38] bg-[#161922] p-1.5">
          <div className="h-1.5 w-3/4 rounded bg-[#A2A9BA]/55" />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mb-3 grid h-16 w-full grid-cols-2 overflow-hidden rounded-xl border border-line"
    >
      <div className="flex flex-col justify-between bg-[#F8F7F3] p-2">
        <span className="h-2 w-8 rounded bg-[#191A1F]/80" />
        <span className="h-3 w-full rounded border border-[#E4E2DA] bg-white" />
      </div>
      <div className="flex flex-col justify-between bg-[#0E1015] p-2">
        <span className="h-2 w-8 rounded bg-[#F2F3F7]/85" />
        <span className="h-3 w-full rounded border border-[#252A38] bg-[#161922]" />
      </div>
    </div>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, changePassword } = useAuth();
  const { preference, resolvedTheme, setPreference } = useTheme();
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
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
            Settings
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage appearance, profile, IANA timezone, focus defaults, security, and
            account lifecycle.
          </p>
        </div>

        {/* Appearance Theme Selector */}
        <section aria-label="Workspace appearance">
          <Card padding="lg">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                  Appearance
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
                  Choose your preferred workspace theme or sync automatically with your
                  device.
                </p>
              </div>
              <Badge tone="accent" dot className="capitalize">
                Active: {resolvedTheme}
              </Badge>
            </div>

            <div
              role="radiogroup"
              aria-label="Theme preference"
              className="mt-5 grid gap-3.5 sm:grid-cols-3"
            >
              {APPEARANCE_OPTIONS.map((option) => {
                const selected = preference === option.value;
                const Icon =
                  option.value === "light"
                    ? SunIcon
                    : option.value === "dark"
                      ? MoonIcon
                      : MonitorIcon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPreference(option.value)}
                    className={cn(
                      "flex flex-col rounded-2xl border p-4 text-left transition-all duration-150",
                      selected
                        ? "border-accent bg-accent-soft/45 ring-2 ring-accent/20"
                        : "border-line bg-subtle/40 hover:border-line-strong hover:bg-subtle",
                    )}
                  >
                    <ThemePreviewSwatch mode={option.value} />
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                        <Icon className="h-4 w-4 text-accent-ink" />
                        <span>{option.label}</span>
                      </span>
                      {selected ? (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
                          <CheckIcon className="h-3 w-3" />
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>
        </section>

        {/* Profile & Focus Defaults */}
        <section aria-label="Profile and focus preferences">
          <Card padding="lg">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-subtle text-ink-secondary">
                <UserIcon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
                  Profile &amp; Preferences
                </h2>
                <p className="text-xs text-ink-secondary">
                  Updating your timezone shifts how Goals and Focus Intelligence group
                  days, weeks, and months.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleProfileSubmit}
              noValidate
              className="mt-6 space-y-4"
            >
              {profileStatus ? (
                <FeedbackBanner
                  tone={profileStatus.type}
                  message={profileStatus.message}
                  onDismiss={() => setProfileStatus(null)}
                />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="settings-name"
                  label="Full name"
                  type="text"
                  error={profileForm.formState.errors.name?.message}
                  {...profileForm.register("name")}
                />

                <Input
                  id="settings-email"
                  label="Email address"
                  type="email"
                  error={profileForm.formState.errors.email?.message}
                  {...profileForm.register("email")}
                />
              </div>

              {isEmailChanged ? (
                <Input
                  id="settings-email-password"
                  label="Current password (required to change email)"
                  type="password"
                  autoComplete="current-password"
                  error={profileForm.formState.errors.currentPassword?.message}
                  {...profileForm.register("currentPassword")}
                />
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
                    className="text-xs font-semibold text-accent-ink hover:underline"
                  >
                    Use device timezone
                  </button>
                </div>
                <input
                  id="settings-timezone"
                  type="text"
                  list="quietspace-iana-timezones"
                  {...profileForm.register("timezone")}
                  aria-invalid={Boolean(profileForm.formState.errors.timezone)}
                  className={cn(
                    "h-10 w-full rounded-xl border bg-surface px-3.5 py-2 text-sm text-ink-primary transition-colors focus:outline-none focus:ring-2",
                    profileForm.formState.errors.timezone
                      ? "border-status-danger focus:border-status-danger focus:ring-status-danger/20"
                      : "border-line hover:border-line-strong focus:border-accent focus:ring-accent/20",
                  )}
                />
                <datalist id="quietspace-iana-timezones">
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz} />
                  ))}
                </datalist>
                <FieldError
                  message={profileForm.formState.errors.timezone?.message}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="settings-focus-minutes"
                  label="Default Focus Duration (1–180 min)"
                  type="number"
                  min={1}
                  max={180}
                  error={
                    profileForm.formState.errors.preferredFocusMinutes?.message
                  }
                  {...profileForm.register("preferredFocusMinutes", {
                    valueAsNumber: true,
                  })}
                />

                <Input
                  id="settings-break-minutes"
                  label="Default Short Break Duration (1–60 min)"
                  type="number"
                  min={1}
                  max={60}
                  error={
                    profileForm.formState.errors.preferredBreakMinutes?.message
                  }
                  {...profileForm.register("preferredBreakMinutes", {
                    valueAsNumber: true,
                  })}
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updateProfileMutation.isPending}
                >
                  {updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
                </Button>
              </div>
            </form>
          </Card>
        </section>

        {/* Change Password */}
        <section aria-label="Change password">
          <Card padding="lg">
            <h2 className="text-lg font-semibold tracking-[-0.015em] text-ink-primary">
              Change Password
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
              Changing your password rotates your active cookie and revokes all older
              sessions.
            </p>

            <form
              onSubmit={handlePasswordSubmit}
              noValidate
              className="mt-5 space-y-4"
            >
              {passwordStatus ? (
                <FeedbackBanner
                  tone={passwordStatus.type}
                  message={passwordStatus.message}
                  onDismiss={() => setPasswordStatus(null)}
                />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  id="settings-current-pw"
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  error={passwordForm.formState.errors.currentPassword?.message}
                  {...passwordForm.register("currentPassword")}
                />

                <Input
                  id="settings-new-pw"
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  error={passwordForm.formState.errors.newPassword?.message}
                  {...passwordForm.register("newPassword")}
                />

                <Input
                  id="settings-confirm-pw"
                  label="Confirm new password"
                  type="password"
                  autoComplete="new-password"
                  error={
                    passwordForm.formState.errors.confirmNewPassword?.message
                  }
                  {...passwordForm.register("confirmNewPassword")}
                />
              </div>

              <div className="pt-1">
                <Button
                  type="submit"
                  variant="secondary"
                  loading={passwordForm.formState.isSubmitting}
                >
                  {passwordForm.formState.isSubmitting
                    ? "Updating..."
                    : "Update Password"}
                </Button>
              </div>
            </form>
          </Card>
        </section>

        {/* Danger Zone */}
        <section aria-label="Delete account">
          <Card
            padding="lg"
            className="border-status-danger/35 bg-surface"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-status-danger" />
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.015em] text-status-danger">
                  Danger Zone
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
                  Permanently delete your account, tasks, focus sessions, distractions,
                  and goals. This cannot be undone.
                </p>
              </div>
            </div>

            {!isDeleteOpen ? (
              <div className="mt-5">
                <Button
                  variant="danger-outline"
                  onClick={() => {
                    setDeleteError(null);
                    deleteForm.reset();
                    setIsDeleteOpen(true);
                  }}
                >
                  Delete Account
                </Button>
              </div>
            ) : (
              <form
                onSubmit={handleDeleteAccount}
                noValidate
                className="mt-5 space-y-4 rounded-2xl border border-status-danger/30 bg-status-danger-bg/60 p-4 sm:p-5 animate-fade-in"
              >
                {deleteError ? (
                  <FeedbackBanner tone="error" message={deleteError} />
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    id="delete-account-password"
                    label="Enter your current password"
                    type="password"
                    autoComplete="current-password"
                    error={deleteForm.formState.errors.currentPassword?.message}
                    {...deleteForm.register("currentPassword")}
                  />

                  <Input
                    id="delete-account-confirm"
                    label="Type DELETE to confirm"
                    type="text"
                    placeholder="DELETE"
                    error={deleteForm.formState.errors.confirmText?.message}
                    {...deleteForm.register("confirmText")}
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Button
                    type="submit"
                    variant="danger"
                    loading={deleteAccountMutation.isPending}
                  >
                    {deleteAccountMutation.isPending
                      ? "Deleting Account..."
                      : "Confirm Permanent Deletion"}
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={deleteAccountMutation.isPending}
                    onClick={() => setIsDeleteOpen(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </section>
      </div>
    </AppLayout>
  );
}
