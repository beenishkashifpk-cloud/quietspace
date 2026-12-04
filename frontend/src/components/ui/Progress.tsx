import type { ReactNode } from "react";
import { cn } from "./cn";

export type ProgressTone = "accent" | "success" | "warning" | "danger";

const BAR_FILL_CLASSES: Record<ProgressTone, string> = {
  accent: "bg-accent",
  success: "bg-status-success",
  warning: "bg-status-warning",
  danger: "bg-status-danger",
};

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  size?: "sm" | "md";
  ariaLabel?: string;
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  tone = "accent",
  size = "md",
  ariaLabel = "Progress",
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(Math.max(0, Math.min(safeMax, value)))}
      className={cn(
        "w-full overflow-hidden rounded-full bg-subtle",
        size === "sm" ? "h-1.5" : "h-2.5",
        className,
      )}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-300 ease-out",
          BAR_FILL_CLASSES[tone],
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const RING_STROKE_CLASSES: Record<ProgressTone, string> = {
  accent: "stroke-accent",
  success: "stroke-status-success",
  warning: "stroke-status-warning",
  danger: "stroke-status-danger",
};

export interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  tone?: ProgressTone;
  className?: string;
  children?: ReactNode;
}

export function ProgressRing({
  progress,
  size = 220,
  strokeWidth = 8,
  tone = "accent",
  className,
  children,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clamped / 100);

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className={cn(
            "transition-[stroke-dashoffset] duration-300 ease-out",
            RING_STROKE_CLASSES[tone],
          )}
        />
      </svg>
      {children ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}
