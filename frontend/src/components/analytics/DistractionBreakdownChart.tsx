import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartTheme } from "../../hooks/useChartTheme";
import type { DistractionAnalyticsResponse } from "../../types/analytics";
import { DISTRACTION_CATEGORY_LABELS } from "../../types/distraction";
import {
  Badge,
  Card,
  EmptyState,
  FeedbackBanner,
  ProgressBar,
  Skeleton,
} from "../ui";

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
  const palette = useChartTheme();
  const chartData = (data?.categories ?? []).map((entry) => ({
    label: DISTRACTION_CATEGORY_LABELS[entry.category],
    count: entry.count,
    percentage: entry.percentage,
  }));

  return (
    <section aria-label="Distraction breakdown chart">
      <Card padding="md">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
              Distractions by Category
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Interruption share across the selected window ({data?.days ?? 30} days).
            </p>
          </div>
          {data ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" size="md">
                Total:{" "}
                <strong className="ml-1 font-mono font-semibold text-ink-primary">
                  {data.total_distractions}
                </strong>
              </Badge>
              <Badge tone="neutral" size="md">
                Per session:{" "}
                <strong className="ml-1 font-mono font-semibold text-ink-primary">
                  {data.distractions_per_session !== null
                    ? data.distractions_per_session
                    : "—"}
                </strong>
              </Badge>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <Skeleton className="h-56 w-full rounded-xl" />
        ) : isError ? (
          <FeedbackBanner
            tone="error"
            message={errorMessage ?? "Unable to load distraction breakdown."}
            onRetry={onRetry}
          />
        ) : chartData.length === 0 ? (
          <EmptyState
            illustration="focus"
            compact
            title="Zero blockers recorded"
            description="No distractions logged during this window."
          />
        ) : (
          <div className="space-y-5">
            <div className="w-full" data-testid="distraction-breakdown-chart">
              <ResponsiveContainer
                width="100%"
                height={224}
                minWidth={240}
                initialDimension={{ width: 640, height: 224 }}
              >
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={palette.gridStroke}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: palette.textMuted, fontSize: 11 }}
                    axisLine={{ stroke: palette.gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: palette.textMuted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: palette.cursorFill }}
                    contentStyle={{
                      backgroundColor: palette.tooltipBg,
                      borderColor: palette.tooltipBorder,
                      color: palette.tooltipText,
                      borderRadius: "0.75rem",
                      fontSize: "12px",
                      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.14)",
                    }}
                    labelStyle={{ color: palette.textPrimary, fontWeight: 600 }}
                    itemStyle={{ color: palette.tooltipText }}
                  />
                  <Bar
                    dataKey="count"
                    name="Distractions"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={40}
                  >
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={entry.label}
                        fill={
                          palette.categoryPalette[
                            idx % palette.categoryPalette.length
                          ]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {chartData.map((entry) => (
                <li
                  key={entry.label}
                  className="rounded-xl border border-line bg-subtle/50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-ink-primary">
                      {entry.label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-ink-secondary">
                      {entry.count} ({entry.percentage}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={entry.percentage}
                    max={100}
                    size="sm"
                    tone="warning"
                    ariaLabel={`${entry.label} share`}
                    className="mt-2"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </section>
  );
}
