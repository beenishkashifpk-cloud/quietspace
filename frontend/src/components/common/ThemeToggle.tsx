import { useTheme } from "../../context/ThemeContext";
import { MoonIcon, SunIcon } from "../icons/Icons";
import { Tooltip } from "../ui/Badge";
import { cn } from "../ui/cn";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const nextLabel =
    resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <Tooltip content={nextLabel} side="bottom-end">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={nextLabel}
        className={cn(
          "inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-ink-secondary shadow-sm transition-colors duration-150 hover:border-line-strong hover:bg-subtle hover:text-ink-primary",
          className,
        )}
      >
        {resolvedTheme === "dark" ? (
          <SunIcon className="h-4 w-4 text-status-warning" />
        ) : (
          <MoonIcon className="h-4 w-4" />
        )}
      </button>
    </Tooltip>
  );
}
