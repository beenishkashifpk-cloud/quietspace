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
    <section
      aria-label="Distraction log"
      className="rounded-xl border border-black/10 bg-surface p-6 shadow-sm"
    >
      <div className="flex flex-col gap-2 border-b border-black/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink-primary">
            Distraction Logger
          </h2>
          <p className="text-xs text-ink-secondary">
            Capture interruptions during or right after a session to uncover focus blockers.
          </p>
        </div>

        {targetSession ? (
          <span className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            Target:{" "}
            {targetSession.task_title
              ? targetSession.task_title
              : targetSession.session_type.replace("_", " ")}
          </span>
        ) : (
          <span className="text-xs text-ink-secondary">
            Start or select a session to log distractions
          </span>
        )}
      </div>

      <form onSubmit={handleLogSubmit} noValidate className="mt-4 space-y-4">
        <div>
          <span className="mb-2 block text-xs font-medium text-ink-secondary">
            Interruption category
          </span>
          <div
            className="flex flex-wrap gap-2"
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
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-accent text-white shadow-sm"
                      : "border border-black/10 bg-canvas text-ink-primary hover:bg-black/5"
                  }`}
                >
                  {DISTRACTION_CATEGORY_LABELS[category]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex-1">
            <label htmlFor="distraction-note-input" className="sr-only">
              Optional distraction note
            </label>
            <input
              id="distraction-note-input"
              type="text"
              placeholder="Optional note (e.g. phone call or notification ping)"
              maxLength={MAX_DISTRACTION_NOTE_LENGTH + 50}
              disabled={!targetSession || logMutation.isPending}
              {...register("note")}
              className="w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:bg-canvas"
            />
            {errors.note ? (
              <p role="alert" className="mt-1 text-xs text-status-error">
                {errors.note.message}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={!targetSession || logMutation.isPending}
            className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {logMutation.isPending ? "Logging..." : "Log Distraction"}
          </button>
        </div>

        {logError ? (
          <div
            role="alert"
            className="rounded-lg border border-status-error/25 bg-status-error/10 px-4 py-2.5 text-xs text-status-error"
          >
            {logError}
          </div>
        ) : null}

        {logFeedback ? (
          <div
            role="status"
            className="rounded-lg border border-status-success/30 bg-status-success/10 px-4 py-2.5 text-xs text-status-success"
          >
            {logFeedback}
          </div>
        ) : null}
      </form>

      <div className="mt-6 border-t border-black/10 pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-secondary">Summary:</span>
            {categoryCounts.length === 0 ? (
              <span className="text-xs text-ink-secondary">No entries yet</span>
            ) : (
              categoryCounts.map((entry) => (
                <span
                  key={entry.category}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-primary"
                >
                  <span>{DISTRACTION_CATEGORY_LABELS[entry.category]}</span>
                  <span className="text-accent">{entry.count}</span>
                </span>
              ))
            )}
          </div>

          <div className="flex items-center gap-2">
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
              className="rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="all">All categories</option>
              {DISTRACTION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {DISTRACTION_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {deleteError ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-status-error/25 bg-status-error/10 px-4 py-2.5 text-xs text-status-error"
          >
            {deleteError}
          </div>
        ) : null}

        {query.isLoading ? (
          <div aria-label="Loading distractions" className="mt-4 space-y-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-12 animate-pulse rounded-lg border border-black/5 bg-canvas"
              />
            ))}
          </div>
        ) : query.isError ? (
          <div className="mt-4 rounded-lg border border-status-error/25 bg-status-error/10 p-4">
            <p className="text-sm font-medium text-status-error">
              {query.error instanceof ApiError
                ? query.error.message
                : "Unable to load distraction history."}
            </p>
            <button
              type="button"
              onClick={() => {
                void query.refetch();
              }}
              className="mt-2 rounded-lg border border-black/15 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary hover:bg-black/5"
            >
              Retry Distractions
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-secondary">
            {categoryFilter === "all"
              ? "No distractions logged yet. Stay focused!"
              : `No ${DISTRACTION_CATEGORY_LABELS[categoryFilter].toLowerCase()} distractions recorded.`}
          </p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-black/10">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-status-warning/35 bg-status-warning/15 px-2.5 py-0.5 text-xs font-medium text-ink-primary">
                        {DISTRACTION_CATEGORY_LABELS[item.category]}
                      </span>
                      {item.task_title ? (
                        <span className="truncate text-xs font-medium text-ink-primary">
                          {item.task_title}
                        </span>
                      ) : null}
                      <span className="text-xs text-ink-secondary">
                        {formatDisplayDateTime(item.logged_at)}
                      </span>
                    </div>
                    {item.note ? (
                      <p className="text-xs text-ink-secondary">{item.note}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {confirmDeleteId === item.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deleteMutation.isPending}
                          onClick={() => {
                            void handleConfirmDelete(item.id);
                          }}
                          className="rounded-lg bg-status-error px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
                        >
                          {deleteMutation.isPending ? "Removing..." : "Confirm Remove"}
                        </button>
                        <button
                          type="button"
                          disabled={deleteMutation.isPending}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-black/15 bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary hover:bg-canvas"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setConfirmDeleteId(item.id);
                        }}
                        aria-label={`Remove distraction ${DISTRACTION_CATEGORY_LABELS[item.category]}`}
                        className="rounded-lg border border-status-error/30 bg-surface px-2.5 py-1 text-xs font-medium text-status-error transition hover:bg-status-error/10"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {totalPages > 1 ? (
              <div className="mt-3 flex items-center justify-between border-t border-black/10 pt-3">
                <p className="text-xs text-ink-secondary">
                  Distractions page {page} of {totalPages} ({total} total)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || query.isFetching}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border border-black/15 bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages || query.isFetching}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border border-black/15 bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary hover:bg-canvas disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
