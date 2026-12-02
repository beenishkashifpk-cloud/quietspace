import type {
  SortOrder,
  TaskPriority,
  TaskSortField,
  TaskStatus,
} from "../../types/task";

export interface TaskFilterState {
  search: string;
  status: TaskStatus | "all";
  priority: TaskPriority | "all";
  overdueOnly: boolean;
  sortBy: TaskSortField;
  sortOrder: SortOrder;
}

interface TaskFiltersBarProps {
  filters: TaskFilterState;
  hasActiveFilters: boolean;
  onChange: (next: Partial<TaskFilterState>) => void;
  onClear: () => void;
}

export function TaskFiltersBar({
  filters,
  hasActiveFilters,
  onChange,
  onClear,
}: TaskFiltersBarProps) {
  return (
    <section
      aria-label="Filter and sort tasks"
      className="rounded-2xl border border-black/10 bg-surface p-4 shadow-sm sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2">
          <label
            htmlFor="task-search"
            className="block text-xs font-medium text-ink-secondary"
          >
            Search
          </label>
          <input
            id="task-search"
            type="search"
            maxLength={100}
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            placeholder="Search title or description..."
            className="mt-1 w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="block text-xs font-medium text-ink-secondary"
          >
            Status
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) =>
              onChange({ status: e.target.value as TaskStatus | "all" })
            }
            className="mt-1 w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-priority"
            className="block text-xs font-medium text-ink-secondary"
          >
            Priority
          </label>
          <select
            id="filter-priority"
            value={filters.priority}
            onChange={(e) =>
              onChange({ priority: e.target.value as TaskPriority | "all" })
            }
            className="mt-1 w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="all">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="sort-by"
            className="block text-xs font-medium text-ink-secondary"
          >
            Sort by
          </label>
          <select
            id="sort-by"
            value={filters.sortBy}
            onChange={(e) =>
              onChange({ sortBy: e.target.value as TaskSortField })
            }
            className="mt-1 w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="created_at">Created date</option>
            <option value="due_date">Due date</option>
            <option value="priority">Priority</option>
            <option value="updated_at">Last updated</option>
            <option value="title">Title</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="sort-order"
            className="block text-xs font-medium text-ink-secondary"
          >
            Order
          </label>
          <select
            id="sort-order"
            value={filters.sortOrder}
            onChange={(e) =>
              onChange({ sortOrder: e.target.value as SortOrder })
            }
            className="mt-1 w-full rounded-lg border border-black/15 bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-primary">
          <input
            type="checkbox"
            checked={filters.overdueOnly}
            onChange={(e) => onChange({ overdueOnly: e.target.checked })}
            className="h-4 w-4 rounded border-black/25 text-accent focus:ring-accent"
          />
          <span>Overdue tasks only</span>
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-accent hover:underline focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2"
          >
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
