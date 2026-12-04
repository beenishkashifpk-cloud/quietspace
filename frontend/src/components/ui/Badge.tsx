import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: "sm" | "md";
  dot?: boolean;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-subtle text-ink-secondary border-line",
  accent: "bg-accent-soft text-accent-ink border-accent/20",
  success: "bg-status-success-bg text-status-success border-status-success/20",
  warning: "bg-status-warning-bg text-status-warning border-status-warning/20",
  danger: "bg-status-danger-bg text-status-danger border-status-danger/20",
  info: "bg-status-info-bg text-status-info border-status-info/20",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-ink-muted",
  accent: "bg-accent",
  success: "bg-status-success",
  warning: "bg-status-warning",
  danger: "bg-status-danger",
  info: "bg-status-info",
};

export function Badge({
  tone = "neutral",
  size = "sm",
  dot = false,
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px] leading-4" : "px-2.5 py-1 text-xs leading-4",
        TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", DOT_CLASSES[tone])}
        />
      ) : null}
      {children}
    </span>
  );
}

export interface TooltipProps {
  content: string;
  side?: "top" | "top-end" | "bottom" | "bottom-end" | "right";
  children: ReactNode;
  className?: string;
}

const POSITION_CLASSES = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-1.5",
  "top-end": "bottom-full right-0 mb-1.5",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-1.5",
  "bottom-end": "top-full right-0 mt-1.5",
  right: "left-full top-1/2 -translate-y-1/2 ml-2",
};

export function Tooltip({
  content,
  side = "top",
  children,
  className,
}: TooltipProps) {
  const tooltipId = useId();
  return (
    <span className={cn("group relative inline-flex", className)} aria-describedby={tooltipId}>
      {children}
      <span
        id={tooltipId}
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-40 hidden sm:block whitespace-nowrap rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink-primary opacity-0 shadow-popover transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
          POSITION_CLASSES[side],
        )}
      >
        {content}
      </span>
    </span>
  );
}
