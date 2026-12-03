import { useEffect, useState } from "react";
import type {
  Goal,
  GoalMetricType,
  GoalPeriodType,
  GoalStatus,
} from "../../types/goal";

interface GoalCardProps {
  goal: Goal;
  isUpdating: boolean;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
  onStatusChange: (goal: Goal, nextStatus: GoalStatus) => Promise<void>;
  onManualProgressUpdate: (goal: Goal, nextValue: number) => Promise<void>;
}

const PERIOD_LABELS: Record<GoalPeriodType, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

const METRIC_LABELS: Record<GoalMetricType, { label: string; unit: string }> = {
  focus_minutes: { label: "Focus Minutes", unit: "min" },
  tasks_completed: { label: "Tasks Completed", unit: "tasks" },
  manual: { label: "Manual Target", unit: "units" },
};

const STATUS_BADGES: Record<GoalStatus, { label: string; className: string }> = {
  active: {
    label: "Active",
    className: "border-accent/30 bg-accent/10 text-accent",
  },
  completed: {
    label: "Completed",
    className: "border-status-success/30 bg-status-success/10 text-status-success",
  },
  archived: {
    label: "Archived",
    className: "border-black/15 bg-canvas text-ink-secondary",
  },
};

export function GoalCard({
  goal,
  isUpdating,
  onEdit,
  onDelete,
  onStatusChange,
  onManualProgressUpdate,
}: GoalCardProps) {
  const [manualDraft, setManualDraft] = useState<string>(String(goal.current_value));

  useEffect(() => {
    setManualDraft(String(goal.current_value));
  }, [goal.current_value]);

  const metricInfo = METRIC_LABELS[goal.metric_type];
  const statusInfo = STATUS_BADGES[goal.status];
  const isManualEditable =
    goal.metric_type === "manual" && goal.status !== "archived";

  const handleSaveManual = async () => {
    const parsed = Number.parseInt(manualDraft, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 1000000) {
      return;
    }
    await onManualProgressUpdate(goal, parsed);
  };

  return (
    <article
      aria-label={`Goal ${goal.title}`}
      className="flex flex-col justify-between rounded-xl border border-black/10 bg-surface p-5 shadow-sm"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-black/10 bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-primary">
              {PERIOD_LABELS[goal.period_type]}
            </span>
            <span className="inline-flex items-center rounded-full border border-accent/25 bg-accent/5 px-2.5 py-0.5 text-xs font-medium text-accent">
              {metricInfo.label}
            </span>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusInfo.className}`}
            >
              {statusInfo.label}
            </span>
            {goal.is_expired ? (
              <span className="inline-flex items-center rounded-full border border-status-warning/40 bg-status-warning/15 px-2.5 py-0.5 text-xs font-medium text-ink-primary">
                Expired
              </span>
            ) : null}
          </div>
        </div>

        <h3 className="mt-3 text-base font-semibold text-ink-primary">
          {goal.title}
        </h3>
        {goal.description ? (
          <p className="mt-1 whitespace-pre-line text-xs text-ink-secondary">
            {goal.description}
          </p>
        ) : null}

        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink-primary">
              {goal.current_value} / {goal.target_value} {metricInfo.unit}
            </span>
            <span className="font-semibold text-accent">
              {goal.progress_percentage}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`Progress for ${goal.title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(goal.progress_percentage)}
            className="h-2 w-full overflow-hidden rounded-full bg-black/10"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                goal.status === "completed" || goal.progress_percentage >= 100
                  ? "bg-status-success"
                  : goal.status === "archived"
                    ? "bg-ink-secondary"
                    : "bg-accent"
              }`}
              style={{ width: `${Math.min(100, goal.progress_percentage)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-ink-secondary">
            <span>
              {goal.start_date} to {goal.end_date}
            </span>
            <span>
              {goal.status === "archived"
                ? "Frozen on archive"
                : goal.metric_type === "manual"
                  ? "Manual check-in"
                  : "Auto-tracked"}
            </span>
          </div>
        </div>

        {isManualEditable ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-black/10 bg-canvas p-2.5">
            <label
              htmlFor={`manual-progress-${goal.id}`}
              className="text-xs font-medium text-ink-secondary"
            >
              Update value:
            </label>
            <input
              id={`manual-progress-${goal.id}`}
              aria-label={`Manual progress for ${goal.title}`}
              type="number"
              min={0}
              max={1000000}
              value={manualDraft}
              onChange={(event) => setManualDraft(event.target.value)}
              disabled={isUpdating}
              className="w-20 rounded-md border border-black/15 bg-surface px-2 py-1 text-xs text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => {
                void handleSaveManual();
              }}
              className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              Save
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => {
                void onManualProgressUpdate(goal, goal.current_value + 1);
              }}
              className="rounded-md border border-black/15 bg-surface px-2 py-1 text-xs font-medium text-ink-primary hover:bg-black/5 disabled:opacity-50"
            >
              +1
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-black/10 pt-3">
        {goal.status === "active" ? (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => {
              void onStatusChange(goal, "completed");
            }}
            className="rounded-lg border border-status-success/35 bg-status-success/10 px-2.5 py-1 text-xs font-medium text-status-success hover:bg-status-success/15 disabled:opacity-50"
          >
            Complete
          </button>
        ) : null}

        <button
          type="button"
          disabled={isUpdating}
          onClick={() => {
            void onStatusChange(
              goal,
              goal.status === "archived" ? "active" : "archived",
            );
          }}
          className="rounded-lg border border-black/15 bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
        >
          {goal.status === "archived" ? "Restore" : "Archive"}
        </button>

        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onEdit(goal)}
          className="rounded-lg border border-black/15 bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
        >
          Edit
        </button>

        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onDelete(goal)}
          className="rounded-lg border border-status-error/30 bg-surface px-2.5 py-1 text-xs font-medium text-status-error hover:bg-status-error/10 disabled:opacity-50"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
