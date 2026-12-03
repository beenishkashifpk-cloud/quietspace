import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface FocusTrendDatum {
  label: string;
  focusMinutes: number;
  completedTasks: number;
}

interface FocusTrendChartProps {
  title: string;
  subtitle: string;
  data: FocusTrendDatum[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function FocusTrendChart({
  title,
  subtitle,
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: FocusTrendChartProps) {
  const hasAnyActivity = data.some(
    (item) => item.focusMinutes > 0 || item.completedTasks > 0,
  );

  return (
    <section
      aria-label={title}
      className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink-primary">
            {title}
          </h2>
          <p className="text-xs text-ink-secondary">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-accent" aria-hidden="true" />
            Focus min
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm bg-status-success"
              aria-hidden="true"
            />
            Tasks done
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-lg bg-canvas" />
      ) : isError ? (
        <div className="rounded-lg border border-status-error/25 bg-status-error/10 p-4">
          <p className="text-sm text-status-error">
            {errorMessage ?? "Unable to load trend chart."}
          </p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded-lg border border-black/15 bg-surface px-3 py-1 text-xs font-medium text-ink-primary hover:bg-canvas"
            >
              Retry
            </button>
          ) : null}
        </div>
      ) : !hasAnyActivity ? (
        <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-black/15 bg-canvas px-4 text-center">
          <p className="text-xs text-ink-secondary">
            No focus sessions or completed tasks recorded in this window yet.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full" data-testid="focus-trend-chart">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 640, height: 256 }}
          >
            <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E4DF" />
              <XAxis
                dataKey="label"
                tick={{ fill: "#747780", fontSize: 11 }}
                axisLine={{ stroke: "#D5D4CE" }}
              />
              <YAxis
                tick={{ fill: "#747780", fontSize: 11 }}
                axisLine={{ stroke: "#D5D4CE" }}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  borderColor: "rgba(32, 33, 36, 0.12)",
                  borderRadius: "0.75rem",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="focusMinutes"
                name="Focus minutes"
                fill="#7566D8"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="completedTasks"
                name="Completed tasks"
                fill="#23865B"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
