import { useEffect, useState } from "react";
import type {
  Goal,
  GoalMetricType,
  GoalPeriodType,
  GoalStatus,
} from "../../types/goal";
import { CheckIcon, EditIcon, TrashIcon } from "../icons/Icons";
import { Badge, Button, Card, ProgressBar, type BadgeTone } from "../ui";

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

const STATUS_META: Record<GoalStatus, { label: string; tone: BadgeTone }> = {
  active: { label: "Active", tone: "accent" },
  completed: { label: "Completed", tone: "success" },
  archived: { label: "Archived", tone: "neutral" },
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
  const statusInfo = STATUS_META[goal.status];
  const isManualEditable =
    goal.metric_type === "manual" && goal.status !== "archived";

  const handleSaveManual = async () => {
    const parsed = Number.parseInt(manualDraft, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 1000000) {
      return;
    }
    await onManualProgressUpdate(goal, parsed);
  };

  const progressTone =
    goal.status === "completed" || goal.progress_percentage >= 100
      ? "success"
      : goal.is_expired
        ? "warning"
        : "accent";

  return (
    <article aria-label={`Goal ${goal.title}`} className="h-full">
      <Card
        variant="interactive"
        padding="md"
        className="flex h-full flex-col justify-between"
      >
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{PERIOD_LABELS[goal.period_type]}</Badge>
            <Badge tone="info">{metricInfo.label}</Badge>
            <Badge tone={statusInfo.tone} dot>
              {statusInfo.label}
            </Badge>
            {goal.is_expired ? <Badge tone="warning">Expired</Badge> : null}
          </div>

          <h3 className="mt-3.5 text-base font-semibold tracking-[-0.015em] text-ink-primary">
            {goal.title}
          </h3>
          {goal.description ? (
            <p className="mt-1 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-ink-secondary">
              {goal.description}
            </p>
          ) : null}

          <div className="mt-4 rounded-xl border border-line bg-subtle/55 p-3.5 space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-mono font-semibold tabular-nums text-ink-primary">
                {goal.current_value} / {goal.target_value} {metricInfo.unit}
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-accent-ink">
                {goal.progress_percentage}%
              </span>
            </div>

            <ProgressBar
              value={goal.progress_percentage}
              max={100}
              size="md"
              tone={progressTone}
              ariaLabel={`Progress for ${goal.title}`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span className="tabular-nums">
                {goal.start_date} to {goal.end_date}
              </span>
              <span className="font-medium">
                {goal.status === "archived"
                  ? "Frozen on archive"
                  : goal.metric_type === "manual"
                    ? "Manual check-in"
                    : "Auto-tracked"}
              </span>
            </div>
          </div>

          {isManualEditable ? (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2.5">
              <label
                htmlFor={`manual-progress-${goal.id}`}
                className="text-xs font-medium text-ink-secondary"
              >
                Check-in:
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isUpdating || goal.current_value <= 0}
                  onClick={() => {
                    void onManualProgressUpdate(
                      goal,
                      Math.max(0, goal.current_value - 1),
                    );
                  }}
                  aria-label={`Decrease manual progress for ${goal.title}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-subtle text-xs font-semibold text-ink-primary transition-colors hover:bg-surface disabled:opacity-45"
                >
                  -1
                </button>
                <input
                  id={`manual-progress-${goal.id}`}
                  aria-label={`Manual progress for ${goal.title}`}
                  type="number"
                  min={0}
                  max={1000000}
                  value={manualDraft}
                  onChange={(event) => setManualDraft(event.target.value)}
                  disabled={isUpdating}
                  className="h-8 w-20 rounded-lg border border-line bg-surface px-2.5 text-center font-mono text-xs tabular-nums text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => {
                    void onManualProgressUpdate(goal, goal.current_value + 1);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-subtle text-xs font-semibold text-ink-primary transition-colors hover:bg-surface disabled:opacity-45"
                >
                  +1
                </button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isUpdating}
                  onClick={() => {
                    void handleSaveManual();
                  }}
                >
                  Save
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3.5">
          {goal.status === "active" ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={isUpdating}
              leftIcon={<CheckIcon className="h-3.5 w-3.5 text-status-success" />}
              onClick={() => {
                void onStatusChange(goal, "completed");
              }}
            >
              Complete
            </Button>
          ) : null}

          <Button
            variant="ghost"
            size="sm"
            disabled={isUpdating}
            onClick={() => {
              void onStatusChange(
                goal,
                goal.status === "archived" ? "active" : "archived",
              );
            }}
          >
            {goal.status === "archived" ? "Restore" : "Archive"}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            disabled={isUpdating}
            leftIcon={<EditIcon className="h-3.5 w-3.5" />}
            onClick={() => onEdit(goal)}
          >
            Edit
          </Button>

          <Button
            variant="danger-outline"
            size="sm"
            disabled={isUpdating}
            leftIcon={<TrashIcon className="h-3.5 w-3.5" />}
            onClick={() => onDelete(goal)}
          >
            Delete
          </Button>
        </div>
      </Card>
    </article>
  );
}
