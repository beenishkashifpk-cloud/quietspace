import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "./cn";

export interface TabOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<TabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const enabledIndices = options
      .map((opt, idx) => (opt.disabled ? -1 : idx))
      .filter((idx) => idx >= 0);
    if (enabledIndices.length === 0) {
      return;
    }

    const pos = enabledIndices.indexOf(currentIndex);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = enabledIndices[(pos + 1) % enabledIndices.length];
      onChange(options[nextIndex].value);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex =
        enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
      onChange(options[prevIndex].value);
    } else if (event.key === "Home") {
      event.preventDefault();
      onChange(options[enabledIndices[0]].value);
    } else if (event.key === "End") {
      event.preventDefault();
      onChange(options[enabledIndices[enabledIndices.length - 1]].value);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-line bg-subtle p-1",
        fullWidth && "w-full",
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed",
              fullWidth && "flex-1",
              size === "sm"
                ? "px-2 py-1 text-[11px] sm:px-2.5 sm:text-xs"
                : "px-3 py-1.5 text-xs sm:text-sm",
              selected
                ? "bg-surface text-ink-primary shadow-sm border border-line/70"
                : "text-ink-secondary hover:text-ink-primary border border-transparent",
            )}
          >
            {option.icon}
            <span>{option.label}</span>
            {option.badge !== undefined ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums",
                  selected ? "bg-accent-soft text-accent-ink" : "bg-surface text-ink-muted",
                )}
              >
                {option.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export { SegmentedControl as Tabs };
