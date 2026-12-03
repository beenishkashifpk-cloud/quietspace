import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DistractionAnalyticsResponse } from "../../types/analytics";
import { DISTRACTION_CATEGORY_LABELS } from "../../types/distraction";

interface DistractionBreakdownChartProps {
  data: DistractionAnalyticsResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function DistractionBreakdownChart({
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: DistractionBreakdownChartProps) {
  const chartData = (data?.categories ?? []).map((entry) => ({
    label: DISTRACTION_CATEGORY_LABELS[entry.category],
    count: entry.count,
    percentage: entry.percentage,
  }));

  return (
    <section
      aria-label="Distraction breakdown chart"
      className="rounded-xl border border-black/10 bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink-primary">
            Distractions by Category
          </h2>
          <p className="text-xs text-ink-secondary">
            Interruption share across the selected window ({data?.days ?? 30} days).
          </p>
        </div>
        {data ? (
          <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
            <span>
              Total:{" "}
              <strong className="font-semibold text-ink-primary">
                {data.total_distractions}
              </strong>
            </span>
            <span>
              Per session:{" "}
              <strong className="font-semibold text-ink-primary">
                {data.distractions_per_session !== null
                  ? data.distractions_per_session
                  : "—"}
              </strong>
            </span>
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="h-56 animate-pulse rounded-lg bg-canvas" />
      ) : isError ? (
        <div className="rounded-lg border border-status-error/25 bg-status-error/10 p-4">
          <p className="text-sm text-status-error">
            {errorMessage ?? "Unable to load distraction breakdown."}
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
      ) : chartData.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-black/15 bg-canvas px-4 text-center">
          <p className="text-xs text-ink-secondary">
            No distractions logged during this window.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="h-56 w-full" data-testid="distraction-breakdown-chart">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 640, height: 224 }}
            >
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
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
                  dataKey="count"
                  name="Distractions"
                  fill="#E5A33A"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {chartData.map((entry) => (
              <li
                key={entry.label}
                className="flex items-center justify-between rounded-lg border border-black/10 bg-canvas px-3 py-2 text-xs"
              >
                <span className="font-medium text-ink-primary">{entry.label}</span>
                <span className="text-ink-secondary">
                  {entry.count} ({entry.percentage}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
