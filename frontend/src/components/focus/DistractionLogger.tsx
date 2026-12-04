import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  useDeleteDistractionMutation,
  useDistractionsQuery,
  useLogDistractionMutation,
} from "../../hooks/useDistractions";
import {
  type DistractionCreateFormValues,
  MAX_DISTRACTION_NOTE_LENGTH,
  distractionCreateSchema,
} from "../../schemas/distractionSchemas";
import { ApiError } from "../../services/apiClient";
import {
  DISTRACTION_CATEGORIES,
  DISTRACTION_CATEGORY_LABELS,
  type DistractionCategory,
} from "../../types/distraction";
import type { FocusSession } from "../../types/focus";
import { formatDisplayDateTime } from "../../utils/dateTime";
import { ChevronDownIcon, FlameIcon, PlusIcon, TrashIcon } from "../icons/Icons";
import { Badge, Button, Card, FeedbackBanner, Skeleton, cn } from "../ui";

interface DistractionLoggerProps {
  targetSession: FocusSession | null;
}

const DISTRACTION_PAGE_SIZE = 5;

export function DistractionLogger({ targetSession }: DistractionLoggerProps) {
  const [categoryFilter, setCategoryFilter] = useState<DistractionCategory | "all">(
    "all",
  );
  const [page, setPage] = useState(1);
  const [logFeedback, setLogFeedback] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const query = useDistractionsQuery({
    category: categoryFilter === "all" ? undefined : categoryFilter,
    page,
    page_size: DISTRACTION_PAGE_SIZE,
  });

  const logMutation = useLogDistractionMutation();
  const deleteMutation = useDeleteDistractionMutation();

  const {
    register,
    setValue,
    watch,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<DistractionCreateFormValues>({
    resolver: zodResolver(distractionCreateSchema),
    defaultValues: {
      category: "phone",
      note: "",
    },
  });

  const selectedCategory = watch("category");

  const handleLogSubmit = handleSubmit(async (values) => {
    if (!targetSession) {
      return;
    }
    setLogError(null);
    setLogFeedback(null);
    const trimmedNote = values.note.trim();
    try {
      await logMutation.mutateAsync({
        sessionId: targetSession.id,
        payload: {
          category: values.category,
          note: trimmedNote.length > 0 ? trimmedNote : null,
        },
      });
      reset({ category: values.category, note: "" });
      setPage(1);
      setLogFeedback(
        `Logged ${DISTRACTION_CATEGORY_LABELS[values.category]} distraction.`,
      );
    } catch (err) {
      setLogError(
        err instanceof ApiError
          ? err.message
          : "Unable to log distraction right now.",
      );
    }
  });

  const handleConfirmDelete = async (distractionId: string) => {
    setDeleteError(null);
    setLogFeedback(null);
    try {
      await deleteMutation.mutateAsync(distractionId);
      setConfirmDeleteId(null);
      setLogFeedback("Distraction removed.");
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : "Unable to delete distraction.",
      );
    }
  };

  const categoryCounts = query.data?.category_counts ?? [];
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = query.data?.total_pages ?? 0;

  return (
    <section aria-label="Distraction log">
      <Card padding="md" className="h-full">
        <div className="flex flex-col gap-2 border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlameIcon className="h-4 w-4 text-status-warning" />
              <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
                Distraction Logger
              </h2>
            </div>

            {targetSession ? (
              <Badge tone="accent" size="sm">
                Target:{" "}
                {targetSession.task_title
                  ? targetSession.task_title
                  : targetSession.session_type.replace("_", " ")}
              </Badge>
            ) : (
              <Badge tone="neutral" size="sm">
                No target session
              </Badge>
            )}
          </div>
          <p className="text-xs text-ink-secondary">
            {targetSession
              ? "Capture interruptions in two clicks to uncover recurring focus blockers."
              : "Start or complete a session to attach interruption logs."}
          </p>
        </div>

        <form onSubmit={handleLogSubmit} noValidate className="mt-4 space-y-3.5">
          <div>
            <span className="mb-2 block text-xs font-medium text-ink-secondary">
              Interruption category
            </span>
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Distraction categories"
            >
              {DISTRACTION_CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setValue("category", category, { shouldValidate: true })
                    }
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150",
                      active
                        ? "border-accent bg-accent text-white shadow-sm"
                        : "border-line bg-subtle text-ink-secondary hover:border-line-strong hover:text-ink-primary",
                    )}
                  >
                    {DISTRACTION_CATEGORY_LABELS[category]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label htmlFor="distraction-note-input" className="sr-only">
                Optional distraction note
              </label>
              <input
                id="distraction-note-input"
                type="text"
                placeholder="Optional note (e.g. Slack ping, hallway noise)"
                maxLength={MAX_DISTRACTION_NOTE_LENGTH + 50}
                disabled={!targetSession || logMutation.isPending}
                {...register("note")}
                className="h-9 w-full rounded-xl border border-line bg-surface px-3 text-xs sm:text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-55"
              />
              {errors.note ? (
                <p role="alert" className="mt-1 text-xs font-medium text-status-danger">
                  {errors.note.message}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={logMutation.isPending}
              disabled={!targetSession || logMutation.isPending}
              leftIcon={<PlusIcon className="h-3.5 w-3.5" />}
            >
              {logMutation.isPending ? "Logging..." : "Log Distraction"}
            </Button>
          </div>

          {logError ? <FeedbackBanner tone="error" message={logError} /> : null}
          {logFeedback ? <FeedbackBanner tone="success" message={logFeedback} /> : null}
        </form>

        <div className="mt-5 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-ink-muted">Summary:</span>
              {categoryCounts.length === 0 ? (
                <span className="text-xs text-ink-muted">No entries yet</span>
              ) : (
                categoryCounts.slice(0, 4).map((entry) => (
                  <Badge key={entry.category} tone="neutral" size="sm">
                    {DISTRACTION_CATEGORY_LABELS[entry.category]}{" "}
                    <span className="font-mono font-semibold text-accent-ink">
                      {entry.count}
                    </span>
                  </Badge>
                ))
              )}
            </div>

            <div className="relative">
              <label htmlFor="distraction-category-filter" className="sr-only">
                Filter distractions by category
              </label>
              <select
                id="distraction-category-filter"
                aria-label="Filter distractions by category"
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(
                    event.target.value as DistractionCategory | "all",
                  );
                  setPage(1);
                  setConfirmDeleteId(null);
                }}
                className="h-8 appearance-none rounded-lg border border-line bg-surface pl-2.5 pr-7 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="all">All categories</option>
                {DISTRACTION_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {DISTRACTION_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            </div>
          </div>

          {deleteError ? (
            <FeedbackBanner tone="error" message={deleteError} className="mt-3" />
          ) : null}

          {query.isLoading ? (
            <div aria-label="Loading distractions" className="mt-3 space-y-2">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : query.isError ? (
            <FeedbackBanner
              tone="error"
              message={
                query.error instanceof ApiError
                  ? query.error.message
                  : "Unable to load distraction history."
              }
              retryLabel="Retry Distractions"
              onRetry={() => {
                void query.refetch();
              }}
              className="mt-3"
            />
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-muted">
              {categoryFilter === "all"
                ? "No distractions logged yet. Stay focused!"
                : `No ${DISTRACTION_CATEGORY_LABELS[categoryFilter].toLowerCase()} distractions recorded.`}
            </p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-line">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="warning" size="sm">
                          {DISTRACTION_CATEGORY_LABELS[item.category]}
                        </Badge>
                        {item.task_title ? (
                          <span className="truncate text-xs font-medium text-ink-primary">
                            {item.task_title}
                          </span>
                        ) : null}
                        <span className="text-[11px] text-ink-muted">
                          {formatDisplayDateTime(item.logged_at)}
                        </span>
                      </div>
                      {item.note ? (
                        <p className="text-xs text-ink-secondary">{item.note}</p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {confirmDeleteId === item.id ? (
                        <>
                          <Button
                            variant="danger"
                            size="sm"
                            loading={deleteMutation.isPending}
                            onClick={() => {
                              void handleConfirmDelete(item.id);
                            }}
                          >
                            {deleteMutation.isPending ? "Removing..." : "Confirm Remove"}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={deleteMutation.isPending}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmDeleteId(item.id);
                          }}
                          aria-label={`Remove distraction ${DISTRACTION_CATEGORY_LABELS[item.category]}`}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-xs font-medium text-ink-muted transition-colors hover:border-status-danger/40 hover:bg-status-danger-bg hover:text-status-danger"
                        >
                          <TrashIcon className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {totalPages > 1 ? (
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  <p className="text-xs text-ink-muted tabular-nums">
                    Page {page} of {totalPages} ({total})
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page <= 1 || query.isFetching}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page >= totalPages || query.isFetching}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Card>
    </section>
  );
}
