import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { Task } from "../src/types/task";

function renderApp(initialPath = "/calendar") {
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

describe("QuietSpace Slice 7 CalendarPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("queries due_from/due_to window, switches Day/Week/Month views, and toggles completion", async () => {
    const requestedUrls: string[] = [];
    const nowNoon = new Date();
    nowNoon.setHours(12, 0, 0, 0);

    let scheduledTask: Task = {
      id: "task-cal-1",
      title: "Submit project milestone",
      description: null,
      priority: "high",
      status: "pending",
      due_date: nowNoon.toISOString(),
      completed_at: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-cal-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes(`/api/v1/tasks/${scheduledTask.id}`) && init?.method === "PATCH") {
        scheduledTask = {
          ...scheduledTask,
          status: "completed",
          completed_at: new Date().toISOString(),
        };
        return new Response(JSON.stringify(scheduledTask), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({
            items: [scheduledTask],
            total: 1,
            page: 1,
            page_size: 100,
            total_pages: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/calendar");

    await waitFor(
      () => {
        expect(screen.getByText("Submit project milestone")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(
      requestedUrls.some(
        (url) =>
          url.includes("/api/v1/tasks") &&
          url.includes("due_from=") &&
          url.includes("due_to="),
      ),
    ).toBe(true);

    fireEvent.click(
      screen.getByRole("button", { name: "Mark Submit project milestone complete" }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Reopen Submit project milestone" }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "month" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "month" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "day" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "day" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  it("renders empty schedule state and recovers from API error on Retry", async () => {
    let attempts = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-cal-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks")) {
        attempts += 1;
        if (attempts === 1) {
          return new Response(JSON.stringify({ detail: "Calendar fetch failed" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 100, total_pages: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/calendar");

    await waitFor(
      () => {
        expect(screen.getByText("Calendar fetch failed")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(
        screen.getByText("No tasks with due dates scheduled in this window."),
      ).toBeInTheDocument();
    });
  });
});
