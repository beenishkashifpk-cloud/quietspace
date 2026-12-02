import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { Task } from "../src/types/task";

function renderApp(initialPath = "/tasks") {
  window.history.pushState({}, "", initialPath);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
}

const sampleUser = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Alex Rivera",
  email: "alex@example.com",
  timezone: "UTC",
  preferred_focus_minutes: 25,
  preferred_break_minutes: 5,
  created_at: "2026-12-02T00:00:00Z",
};

const sampleTaskOne: Task = {
  id: "aaaa1111-1111-1111-1111-111111111111",
  title: "Finish CIT331 assignment",
  description: "Write ER diagram section",
  priority: "urgent",
  status: "pending",
  due_date: "2020-01-01T10:00:00Z",
  completed_at: null,
  created_at: "2026-12-01T08:00:00Z",
  updated_at: "2026-12-01T08:00:00Z",
};

const sampleTaskTwo: Task = {
  id: "bbbb2222-2222-2222-2222-222222222222",
  title: "Review database indexes",
  description: null,
  priority: "low",
  status: "completed",
  due_date: null,
  completed_at: "2026-12-02T09:00:00Z",
  created_at: "2026-12-01T07:00:00Z",
  updated_at: "2026-12-02T09:00:00Z",
};

describe("QuietSpace Slice 2 TasksPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders loading skeleton, then tasks with priority/status/overdue badges", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-task-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({
            items: [sampleTaskOne, sampleTaskTwo],
            total: 2,
            page: 1,
            page_size: 10,
            total_pages: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/tasks");

    await waitFor(
      () => {
        expect(screen.getByText("Finish CIT331 assignment")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.getByText("Review database indexes")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText("2 tasks found")).toBeInTheDocument();
  });

  it("shows empty state and error state with retry recovery", async () => {
    let failTasks = true;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-task-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks")) {
        if (failTasks) {
          return new Response(JSON.stringify({ detail: "Database timeout" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            items: [],
            total: 0,
            page: 1,
            page_size: 10,
            total_pages: 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/tasks");

    await waitFor(
      () => {
        expect(screen.getByText(/Unable to load tasks/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.getByText("Database timeout")).toBeInTheDocument();

    failTasks = false;
    fireEvent.click(screen.getByRole("button", { name: /^Retry$/i }));

    await waitFor(
      () => {
        expect(screen.getByText("No tasks yet")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
  });

  it("validates and creates a task with UTC ISO due_date and X-CSRF-Token", async () => {
    let tasks: Task[] = [];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-create" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks") && method === "GET") {
        return new Response(
          JSON.stringify({
            items: tasks,
            total: tasks.length,
            page: 1,
            page_size: 10,
            total_pages: tasks.length > 0 ? 1 : 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/v1/tasks" && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const created: Task = {
          id: "cccc3333-3333-3333-3333-333333333333",
          title: body.title,
          description: body.description,
          priority: body.priority,
          status: body.status,
          due_date: body.due_date,
          completed_at: null,
          created_at: "2026-12-02T10:00:00Z",
          updated_at: "2026-12-02T10:00:00Z",
        };
        tasks = [created];
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/tasks");

    await waitFor(
      () => {
        expect(screen.getByText("No tasks yet")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /\+ New Task/i }));

    const dialog = await screen.findByRole("dialog");
    const modal = within(dialog);

    // Submit empty title -> Zod validation message appears without calling POST.
    fireEvent.click(modal.getByRole("button", { name: /^Create task$/i }));
    await waitFor(() => {
      expect(modal.getByText("Task title is required.")).toBeInTheDocument();
    });

    const localDueInput = "2026-12-15T16:45";
    const expectedUtcIso = new Date(2026, 11, 15, 16, 45, 0, 0).toISOString();

    fireEvent.change(modal.getByLabelText(/^Title$/i), {
      target: { value: "Prepare portfolio demo" },
    });
    fireEvent.change(modal.getByLabelText(/Description/i), {
      target: { value: "Record walkthrough" },
    });
    fireEvent.change(modal.getByLabelText(/^Priority$/i), {
      target: { value: "high" },
    });
    fireEvent.change(modal.getByLabelText(/Due date & time/i), {
      target: { value: localDueInput },
    });

    fireEvent.click(modal.getByRole("button", { name: /^Create task$/i }));

    await waitFor(
      () => {
        expect(screen.getByText("Prepare portfolio demo")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.getByText("Task created.")).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      ([u, opts]) => String(u) === "/api/v1/tasks" && opts?.method === "POST",
    );
    expect(postCall).toBeDefined();
    const postHeaders = postCall?.[1]?.headers as Headers;
    expect(postHeaders.get("X-CSRF-Token")).toBe("csrf-create");
    expect(JSON.parse(String(postCall?.[1]?.body))).toEqual({
      title: "Prepare portfolio demo",
      description: "Record walkthrough",
      priority: "high",
      status: "pending",
      due_date: expectedUtcIso,
    });
  });

  it("edits a task, clears due_date to null, toggles completion, and deletes with 204 confirmation", async () => {
    let currentTasks: Task[] = [{ ...sampleTaskOne }];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-edit" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("/api/v1/tasks") && method === "GET") {
        return new Response(
          JSON.stringify({
            items: currentTasks,
            total: currentTasks.length,
            page: 1,
            page_size: 10,
            total_pages: currentTasks.length > 0 ? 1 : 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === `/api/v1/tasks/${sampleTaskOne.id}` && method === "PATCH") {
        const patch = JSON.parse(String(init?.body ?? "{}"));
        currentTasks = [
          {
            ...currentTasks[0],
            ...patch,
            completed_at:
              patch.status === "completed" ? "2026-12-02T15:00:00Z" : null,
          },
        ];
        return new Response(JSON.stringify(currentTasks[0]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === `/api/v1/tasks/${sampleTaskOne.id}` && method === "DELETE") {
        currentTasks = [];
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/tasks");

    await waitFor(
      () => {
        expect(screen.getByText("Finish CIT331 assignment")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // Edit task and clear due date.
    fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
    const editDialog = await screen.findByRole("dialog");
    const editModal = within(editDialog);

    fireEvent.click(editModal.getByRole("button", { name: /Clear due date/i }));
    fireEvent.change(editModal.getByLabelText(/^Title$/i), {
      target: { value: "Finish CIT331 final draft" },
    });
    fireEvent.click(editModal.getByRole("button", { name: /Save changes/i }));

    await waitFor(
      () => {
        expect(screen.getByText("Finish CIT331 final draft")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    const editCall = fetchMock.mock.calls.find(
      ([u, opts]) =>
        String(u) === `/api/v1/tasks/${sampleTaskOne.id}` && opts?.method === "PATCH",
    );
    expect(JSON.parse(String(editCall?.[1]?.body))).toMatchObject({
      title: "Finish CIT331 final draft",
      due_date: null,
    });

    // Quick toggle completion.
    fireEvent.click(
      screen.getByRole("button", {
        name: /Mark "Finish CIT331 final draft" as completed/i,
      }),
    );

    await waitFor(
      () => {
        expect(screen.getByText("Task marked as completed.")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // Delete flow: cancel first, then confirm 204 delete.
    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Delete task\?/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    expect(screen.queryByRole("heading", { name: /Delete task\?/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Delete$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Delete task$/i }));

    await waitFor(
      () => {
        expect(screen.getByText("Task deleted.")).toBeInTheDocument();
        expect(screen.getByText("No tasks yet")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    const deleteCall = fetchMock.mock.calls.find(
      ([u, opts]) =>
        String(u) === `/api/v1/tasks/${sampleTaskOne.id}` && opts?.method === "DELETE",
    );
    expect(deleteCall).toBeDefined();
    expect((deleteCall?.[1]?.headers as Headers).get("X-CSRF-Token")).toBe("csrf-edit");
  });

  it("applies search, status, priority, overdue filters, sorting, and pagination query parameters", async () => {
    const requestedUrls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-filter" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("/api/v1/tasks")) {
        requestedUrls.push(url);
        return new Response(
          JSON.stringify({
            items: [sampleTaskOne],
            total: 15,
            page: url.includes("page=2") ? 2 : 1,
            page_size: 10,
            total_pages: 2,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/tasks");

    await waitFor(
      () => {
        expect(screen.getByText("Finish CIT331 assignment")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.change(screen.getByLabelText(/^Status$/i), {
      target: { value: "pending" },
    });
    fireEvent.change(screen.getByLabelText(/^Priority$/i), {
      target: { value: "urgent" },
    });
    fireEvent.change(screen.getByLabelText(/^Sort by$/i), {
      target: { value: "due_date" },
    });
    fireEvent.change(screen.getByLabelText(/^Order$/i), {
      target: { value: "asc" },
    });
    fireEvent.click(screen.getByLabelText(/Overdue tasks only/i));
    fireEvent.change(screen.getByLabelText(/^Search$/i), {
      target: { value: "CIT331" },
    });

    await waitFor(
      () => {
        const lastUrl = requestedUrls.at(-1) ?? "";
        expect(lastUrl).toContain("status=pending");
        expect(lastUrl).toContain("priority=urgent");
        expect(lastUrl).toContain("overdue=true");
        expect(lastUrl).toContain("search=CIT331");
        expect(lastUrl).toContain("sort_by=due_date");
        expect(lastUrl).toContain("sort_order=asc");
        expect(lastUrl).toContain("page=1");
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /^Next$/i }));

    await waitFor(
      () => {
        expect(requestedUrls.at(-1)).toContain("page=2");
      },
      { timeout: 5000 },
    );
  });

  it("re-verifies AuthContext on 401 from /tasks and redirects to /login when session expired", async () => {
    let sessionValid = true;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        if (sessionValid) {
          return new Response(
            JSON.stringify({ user: sampleUser, csrf_token: "csrf-exp" }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ detail: "Session expired." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.startsWith("/api/v1/tasks")) {
        sessionValid = false;
        return new Response(JSON.stringify({ detail: "Session is invalid or has expired." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/tasks");

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
  });
});
