import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "./Badge";
import { Card } from "./Card";
import { cn } from "./cn";

export interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: string;
  delta?: string;
  deltaTone?: BadgeTone;
  icon?: ReactNode;
  loading?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  delta,
  deltaTone = "neutral",
  icon,
  loading = false,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <Card padding="sm" className={cn("flex h-full flex-col justify-between gap-3", className)}>
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-24 animate-pulse rounded bg-subtle" />
          <div className="h-6 w-6 animate-pulse rounded-lg bg-subtle" />
        </div>
        <div className="h-8 w-20 animate-pulse rounded bg-subtle" />
        <div className="h-3 w-32 animate-pulse rounded bg-subtle" />
      </Card>
    );
  }

  return (
    <Card
      variant="interactive"
      padding="sm"
      className={cn("flex h-full flex-col justify-between gap-3 p-5", className)}
    >
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-secondary">{label}</span>
        {icon ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-secondary transition-colors duration-200 group-hover:bg-accent-soft group-hover:text-accent-ink">
            {icon}
          </span>
        ) : null}
      </div>

      <div className="relative z-10 flex items-baseline justify-between gap-2">
        <div className="tabular-nums text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
          {value}
        </div>
        {delta ? (
          <Badge tone={deltaTone} size="sm">
            {delta}
          </Badge>
        ) : null}
      </div>

      {hint ? (
        <p className="relative z-10 text-xs leading-relaxed text-ink-muted">{hint}</p>
      ) : (
        <span aria-hidden="true" className="h-4" />
      )}
    </Card>
  );
}
