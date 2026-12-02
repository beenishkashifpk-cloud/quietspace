import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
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
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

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
    <div className="flex min-h-screen flex-col justify-center bg-canvas px-6 py-12 text-ink-primary">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-black/10 bg-surface p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-semibold text-white"
            >
              Q
            </span>
            <span className="text-lg font-semibold tracking-tight">QuietSpace</span>
          </Link>
          <span className="text-xs font-medium text-ink-secondary">Register</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Start tracking focused work with an isolated personal workspace.
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-status-error/30 bg-status-error/5 px-4 py-3 text-sm text-status-error"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="register-name" className="block text-sm font-medium">
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              {...register("name")}
              aria-invalid={Boolean(errors.name)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              placeholder="Alex Rivera"
            />
            {errors.name && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="register-email" className="block text-sm font-medium">
              Email
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              {...register("email")}
              aria-invalid={Boolean(errors.email)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              placeholder="you@example.com"
            />
            {errors.email && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="register-password" className="block text-sm font-medium">
              Password
            </label>
            <input
              id="register-password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
              aria-invalid={Boolean(errors.password)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <p className="mt-1 text-xs text-ink-secondary">
              At least 10 characters with uppercase, lowercase, and a number.
            </p>
            {errors.password && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.password.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="register-confirm" className="block text-sm font-medium">
              Confirm password
            </label>
            <input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              {...register("confirmPassword")}
              aria-invalid={Boolean(errors.confirmPassword)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            {errors.confirmPassword && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-60"
          >
            {isSubmitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
