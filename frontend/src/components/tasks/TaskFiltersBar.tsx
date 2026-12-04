import type {
  SortOrder,
  TaskPriority,
  TaskSortField,
  TaskStatus,
} from "../../types/task";
import { CloseIcon, SearchIcon } from "../icons/Icons";
import { Button, Card, Input, Select, Toggle } from "../ui";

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
    <section aria-label="Filter and sort tasks">
      <Card padding="sm" className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <Input
              id="task-search"
              label="Search"
              type="search"
              maxLength={100}
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value })}
              placeholder="Search title or description..."
              leftIcon={<SearchIcon className="h-4 w-4" />}
            />
          </div>

          <Select
            id="filter-status"
            label="Status"
            value={filters.status}
            onChange={(e) =>
              onChange({ status: e.target.value as TaskStatus | "all" })
            }
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>

          <Select
            id="filter-priority"
            label="Priority"
            value={filters.priority}
            onChange={(e) =>
              onChange({ priority: e.target.value as TaskPriority | "all" })
            }
          >
            <option value="all">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>

          <Select
            id="sort-by"
            label="Sort by"
            value={filters.sortBy}
            onChange={(e) =>
              onChange({ sortBy: e.target.value as TaskSortField })
            }
          >
            <option value="created_at">Created date</option>
            <option value="due_date">Due date</option>
            <option value="priority">Priority</option>
            <option value="updated_at">Last updated</option>
            <option value="title">Title</option>
          </Select>

          <Select
            id="sort-order"
            label="Order"
            value={filters.sortOrder}
            onChange={(e) =>
              onChange({ sortOrder: e.target.value as SortOrder })
            }
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </Select>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
          <Toggle
            id="overdue-tasks-toggle"
            label="Overdue tasks only"
            checked={filters.overdueOnly}
            onChange={(checked) => onChange({ overdueOnly: checked })}
          />

          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<CloseIcon className="h-3.5 w-3.5" />}
              onClick={onClear}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </Card>
    </section>
  );
}
