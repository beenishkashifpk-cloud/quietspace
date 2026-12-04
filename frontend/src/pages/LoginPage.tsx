import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { EyeIcon, EyeOffIcon } from "../components/icons/Icons";
import { AuthSplitLayout } from "../components/layout/AuthSplitLayout";
import { Button, FeedbackBanner, Input } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { loginSchema, type LoginFormValues } from "../schemas/authSchemas";
import { ApiError } from "../services/apiClient";

export function LoginPage() {
  useDocumentMeta({
    title: "Sign in — QuietSpace",
    noindex: true,
  });

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
    <AuthSplitLayout badgeLabel="Sign in">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Sign in to continue your personal focus workspace.
        </p>
      </div>

      {serverError ? (
        <FeedbackBanner tone="error" message={serverError} className="mt-5" />
      ) : null}

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="mt-6 space-y-4"
      >
        <Input
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          id="login-password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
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

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={isSubmitting}
          className="mt-2"
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 border-t border-line pt-5 text-center text-sm text-ink-secondary">
        New to QuietSpace?{" "}
        <Link
          to="/register"
          className="font-semibold text-accent-ink hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
