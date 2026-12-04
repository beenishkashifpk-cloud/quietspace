import type { ReactNode } from "react";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
} from "../icons/Icons";
import { Button } from "./Button";
import { cn } from "./cn";

export type EmptyIllustrationType =
  | "tasks"
  | "focus"
  | "goals"
  | "analytics"
  | "calendar"
  | "search";

function EmptyIllustration({ type }: { type: EmptyIllustrationType }) {
  return (
    <div
      aria-hidden="true"
      className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-subtle text-accent-ink"
    >
      {type === "tasks" ? (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none">
          <rect
            x="9"
            y="8"
            width="30"
            height="32"
            rx="5"
            className="fill-surface stroke-line-strong"
            strokeWidth="2"
          />
          <path
            d="m16 20 2.5 2.5L23 18"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M27 20h6M16 29h17"
            className="stroke-ink-muted"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ) : type === "focus" ? (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none">
          <circle
            cx="24"
            cy="25"
            r="14"
            className="fill-surface stroke-line-strong"
            strokeWidth="2"
          />
          <path
            d="M24 11a14 14 0 0 1 12.12 7"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M24 18v7l4.5 3.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : type === "goals" ? (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none">
          <circle
            cx="24"
            cy="24"
            r="15"
            className="fill-surface stroke-line-strong"
            strokeWidth="2"
          />
          <circle cx="24" cy="24" r="9" stroke="currentColor" strokeWidth="2" />
          <circle cx="24" cy="24" r="3" fill="currentColor" />
        </svg>
      ) : type === "analytics" ? (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none">
          <path
            d="M10 37h28"
            className="stroke-line-strong"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect x="13" y="25" width="5" height="9" rx="1.5" className="fill-subtle stroke-line-strong" strokeWidth="1.5" />
          <rect x="21.5" y="18" width="5" height="16" rx="1.5" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.5" />
          <rect x="30" y="12" width="5" height="22" rx="1.5" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ) : type === "calendar" ? (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none">
          <rect
            x="9"
            y="12"
            width="30"
            height="26"
            rx="4"
            className="fill-surface stroke-line-strong"
            strokeWidth="2"
          />
          <path d="M9 20h30" className="stroke-line-strong" strokeWidth="2" />
          <path d="M17 8v6M31 8v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="29" r="3" fill="currentColor" />
        </svg>
      ) : (
        <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none">
          <circle
            cx="21"
            cy="21"
            r="10"
            className="fill-surface"
            stroke="currentColor"
            strokeWidth="2.2"
          />
          <path
            d="m29 29 8 8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}

export interface EmptyStateProps {
  illustration?: EmptyIllustrationType;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  illustration = "focus",
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed border-line-strong bg-surface/60 text-center",
        compact ? "px-5 py-8" : "px-6 py-12",
        className,
      )}
    >
      <EmptyIllustration type={illustration} />
      <h3 className="text-base font-semibold text-ink-primary">{title}</h3>
      {description ? (
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-subtle", className)}
    />
  );
}

export function SkeletonCard({ rows = 2 }: { rows?: number }) {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-line bg-surface p-5 shadow-card"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="mt-3 space-y-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={cn("h-3", idx === rows - 1 ? "w-2/3" : "w-full")}
          />
        ))}
      </div>
    </div>
  );
}

export type BannerTone = "error" | "success" | "warning" | "info";

const BANNER_CLASSES: Record<BannerTone, string> = {
  error: "border-status-danger/30 bg-status-danger-bg text-status-danger",
  success: "border-status-success/30 bg-status-success-bg text-status-success",
  warning: "border-status-warning/30 bg-status-warning-bg text-status-warning",
  info: "border-status-info/30 bg-status-info-bg text-status-info",
};

export interface FeedbackBannerProps {
  tone?: BannerTone;
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
  className?: string;
}

export function FeedbackBanner({
  tone = "error",
  title,
  message,
  onRetry,
  retryLabel = "Retry",
  onDismiss,
  className,
}: FeedbackBannerProps) {
  const isAlert = tone === "error" || tone === "warning";

  return (
    <div
      role={isAlert ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm animate-fade-in",
        BANNER_CLASSES[tone],
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        {tone === "success" ? (
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div>
          {title ? <p className="font-semibold">{title}</p> : null}
          <p className={cn(title && "mt-0.5 text-xs sm:text-sm opacity-95")}>{message}</p>
        </div>
      </div>

      {(onRetry || onDismiss) ? (
        <div className="flex items-center gap-2">
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null}
          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
