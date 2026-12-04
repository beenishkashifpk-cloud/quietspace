import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartTheme } from "../../hooks/useChartTheme";
import { Card, EmptyState, FeedbackBanner, Skeleton } from "../ui";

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
  emptyAction?: ReactNode;
}

export function FocusTrendChart({
  title,
  subtitle,
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  emptyAction,
}: FocusTrendChartProps) {
  const palette = useChartTheme();
  const hasAnyActivity = data.some(
    (item) => item.focusMinutes > 0 || item.completedTasks > 0,
  );

  return (
    <Card
      aria-label={title}
      padding="md"
      className="flex h-full flex-col justify-between"
    >
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3.5 text-xs font-medium text-ink-secondary">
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
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : isError ? (
        <FeedbackBanner
          tone="error"
          message={errorMessage ?? "Unable to load trend chart."}
          onRetry={onRetry}
        />
      ) : !hasAnyActivity ? (
        <EmptyState
          illustration="analytics"
          compact
          title="Activity pulse ready"
          description="No focus sessions or completed tasks recorded in this window yet."
          action={emptyAction}
        />
      ) : (
        <div className="w-full" data-testid="focus-trend-chart">
          <ResponsiveContainer
            width="100%"
            height={256}
            minWidth={240}
            initialDimension={{ width: 640, height: 256 }}
          >
            <BarChart
              data={data}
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
                dataKey="focusMinutes"
                name="Focus minutes"
                fill={palette.accent}
                radius={[5, 5, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="completedTasks"
                name="Completed tasks"
                fill={palette.success}
                radius={[5, 5, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
