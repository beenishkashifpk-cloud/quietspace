import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { EyeIcon, EyeOffIcon } from "../components/icons/Icons";
import { AuthSplitLayout } from "../components/layout/AuthSplitLayout";
import { Button, FeedbackBanner, Input } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { registerSchema, type RegisterFormValues } from "../schemas/authSchemas";
import { ApiError } from "../services/apiClient";

function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function RegisterPage() {
  useDocumentMeta({
    title: "Create account — QuietSpace",
    noindex: true,
  });

  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount({
        name: values.name,
        email: values.email,
        password: values.password,
        timezone: detectBrowserTimezone(),
      });
      navigate("/app", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError("Unable to reach the server. Please try again.");
      }
    }
  };

  return (
    <AuthSplitLayout badgeLabel="Register">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Start tracking focused work inside an isolated personal workspace.
        </p>
      </div>

      {serverError ? (
        <FeedbackBanner tone="error" message={serverError} className="mt-5" />
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <Input
          id="register-name"
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Alex Rivera"
          error={errors.name?.message}
          {...register("name")}
        />

        <Input
          id="register-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          id="register-password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          hint="At least 10 characters with uppercase, lowercase, and a number."
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
            >
              {showPassword ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          }
          {...register("password")}
        />

        <Input
          id="register-confirm"
          label="Confirm password"
          type={showConfirm ? "text" : "password"}
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={
                showConfirm
                  ? "Hide password confirmation"
                  : "Show password confirmation"
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
            >
              {showConfirm ? (
                <EyeOffIcon className="h-4 w-4" />
              ) : (
                <EyeIcon className="h-4 w-4" />
              )}
            </button>
          }
          {...register("confirmPassword")}
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
          className="mt-2"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>

        <p className="pt-1 text-center text-xs leading-relaxed text-ink-muted">
          By creating an account, you agree to our{" "}
          <Link to="/terms" className="font-medium text-accent-ink hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="font-medium text-accent-ink hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </form>

      <p className="mt-6 border-t border-line pt-5 text-center text-sm text-ink-secondary">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-accent-ink hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
