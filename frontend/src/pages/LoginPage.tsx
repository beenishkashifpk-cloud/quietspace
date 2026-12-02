
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { loginSchema, type LoginFormValues } from "../schemas/authSchemas";
import { ApiError } from "../services/apiClient";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [serverError, setServerError] = useState<string | null>(null);

  // Only allow safe internal redirect paths.
  const requestedDestination = (
    location.state as { from?: string } | null
  )?.from;

  const destination =
    requestedDestination?.startsWith("/") &&
    !requestedDestination.startsWith("//") &&
    !requestedDestination.includes("\\")
      ? requestedDestination
      : "/app";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);

    try {
      await login({
        email: values.email,
        password: values.password,
      });

      navigate(destination, { replace: true });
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

            <span className="text-lg font-semibold tracking-tight">
              QuietSpace
            </span>
          </Link>

          <span className="text-xs font-medium text-ink-secondary">
            Sign in
          </span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back
        </h1>

        <p className="mt-1 text-sm text-ink-secondary">
          Sign in to continue your focus workspace.
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-status-error/30 bg-status-error/5 px-4 py-3 text-sm text-status-error"
          >
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium"
            >
              Email
            </label>

            <input
              id="login-email"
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
            <label
              htmlFor="login-password"
              className="block text-sm font-medium"
            >
              Password
            </label>

            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
              aria-invalid={Boolean(errors.password)}
              className="mt-1.5 w-full rounded-lg border border-black/15 bg-surface px-3.5 py-2.5 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />

            {errors.password && (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 disabled:opacity-60"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          New to QuietSpace?{" "}
          <Link
            to="/register"
            className="font-medium text-accent hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
