import { useRef, type HTMLAttributes, type PointerEvent, type ReactNode } from "react";
import { cn } from "./cn";

export type CardVariant = "default" | "elevated" | "subtle" | "interactive";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: "bg-surface border border-line shadow-card",
  elevated: "bg-elevated border border-line shadow-popover",
  subtle: "bg-subtle border border-line",
  interactive:
    "group relative overflow-hidden bg-surface border border-line shadow-card transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-popover",
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function Card({
  variant = "default",
  padding = "md",
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}: CardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const isInteractive = variant === "interactive";

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (isInteractive && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      cardRef.current.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
      cardRef.current.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
      cardRef.current.style.setProperty("--spot-opacity", "1");
    }
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (isInteractive && cardRef.current) {
      cardRef.current.style.setProperty("--spot-opacity", "0");
    }
    onPointerLeave?.(event);
  };

  return (
    <div
      ref={cardRef}
      data-spotlight-card={isInteractive ? "" : undefined}
      onPointerMove={isInteractive ? handlePointerMove : onPointerMove}
      onPointerLeave={isInteractive ? handlePointerLeave : onPointerLeave}
      className={cn("rounded-2xl", VARIANT_CLASSES[variant], PADDING_CLASSES[padding], className)}
      {...rest}
    >
      {isInteractive ? (
        <span
          aria-hidden="true"
          style={{
            opacity: "var(--spot-opacity, 0)",
            background:
              "radial-gradient(320px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgb(var(--accent-primary) / 0.1), transparent 70%)",
          }}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        />
      ) : null}
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn("text-base font-semibold tracking-[-0.015em] text-ink-primary", className)}
      {...rest}
    >
      {children}
    </h2>
  );
}

export function CardDescription({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-xs text-ink-secondary", className)} {...rest}>
      {children}
    </p>
  );
}

export function CardContent({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("mt-4", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4", className)}
      {...rest}
    >
      {children}
    </div>
  );
}
