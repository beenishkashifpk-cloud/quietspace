import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import type { Distraction } from "../src/types/distraction";
import type { FocusSession } from "../src/types/focus";

function renderApp(initialPath = "/focus") {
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

const activeSession: FocusSession = {
  id: "sess-1111-1111-1111-111111111111",
  task_id: "task-1111-1111-1111-111111111111",
  task_title: "Write Focus Analytics Spec",
  session_type: "focus",
  planned_duration: 1500,
  actual_duration: 0,
  status: "active",
  started_at: "2026-12-03T10:00:00Z",
  paused_at: null,
  total_paused_seconds: 0,
  ended_at: null,
  created_at: "2026-12-03T10:00:00Z",
  updated_at: "2026-12-03T10:00:00Z",
  elapsed_seconds: 120,
  remaining_seconds: 1380,
  is_expired: false,
  server_now: "2026-12-03T10:02:00Z",
};

describe("QuietSpace Slice 4 DistractionLogger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs a distraction for an active session with Zod note validation and CSRF header", async () => {
    const loggedRequests: Array<{ body: Record<string, unknown>; csrf: string | null }> = [];
    const entries: Distraction[] = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-dist-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(activeSession), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/focus/sessions")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url.includes(`/api/v1/focus/${activeSession.id}/distractions`) &&
        init?.method === "POST"
      ) {
        const headers = new Headers(init.headers);
        const body = JSON.parse(String(init.body));
        loggedRequests.push({ body, csrf: headers.get("X-CSRF-Token") });
        const created: Distraction = {
          id: "dist-1111-1111-1111-111111111111",
          focus_session_id: activeSession.id,
          session_type: "focus",
          task_title: activeSession.task_title,
          category: body.category,
          note: body.note ?? null,
          logged_at: "2026-12-03T10:03:00Z",
          created_at: "2026-12-03T10:03:00Z",
        };
        entries.unshift(created);
        return new Response(JSON.stringify(created), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/distractions")) {
        return new Response(
          JSON.stringify({
            items: entries,
            total: entries.length,
            page: 1,
            page_size: 5,
            total_pages: entries.length > 0 ? 1 : 0,
            category_counts:
              entries.length > 0 ? [{ category: "notifications", count: 1 }] : [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    const logSection = await screen.findByRole(
      "region",
      { name: "Distraction log" },
      { timeout: 5000 },
    );

    await waitFor(
      () => {
        expect(
          within(logSection).getByText("Target: Write Focus Analytics Spec"),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    const noteInput = within(logSection).getByLabelText("Optional distraction note");
    fireEvent.change(noteInput, { target: { value: "x".repeat(501) } });
    fireEvent.click(within(logSection).getByRole("button", { name: "Log Distraction" }));

    expect(
      await within(logSection).findByText("Note cannot exceed 500 characters."),
    ).toBeInTheDocument();
    expect(loggedRequests).toHaveLength(0);

    fireEvent.click(
      within(logSection).getByRole("button", { name: "Notifications" }),
    );
    fireEvent.change(noteInput, { target: { value: "Slack desktop popup" } });
    fireEvent.click(within(logSection).getByRole("button", { name: "Log Distraction" }));

    await waitFor(() => {
      expect(
        within(logSection).getByText("Logged Notifications distraction."),
      ).toBeInTheDocument();
      expect(within(logSection).getByText("Slack desktop popup")).toBeInTheDocument();
    });

    expect(loggedRequests).toHaveLength(1);
    expect(loggedRequests[0]?.csrf).toBe("csrf-dist-1");
    expect(loggedRequests[0]?.body).toEqual({
      category: "notifications",
      note: "Slack desktop popup",
    });
  });

  it("filters distractions by category, paginates, and deletes an entry with 204", async () => {
    const requestedUrls: string[] = [];
    let deleteCsrf: string | null = null;
    let deleted = false;

    const existing: Distraction = {
      id: "dist-2222-2222-2222-222222222222",
      focus_session_id: activeSession.id,
      session_type: "focus",
      task_title: "Write Focus Analytics Spec",
      category: "noise",
      note: "Hallway construction",
      logged_at: "2026-12-03T10:05:00Z",
      created_at: "2026-12-03T10:05:00Z",
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-dist-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/focus/active")) {
        return new Response(JSON.stringify(null), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/focus/sessions")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/tasks")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 50, total_pages: 0 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url.includes(`/api/v1/distractions/${existing.id}`) &&
        init?.method === "DELETE"
      ) {
        deleteCsrf = new Headers(init.headers).get("X-CSRF-Token");
        deleted = true;
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/v1/distractions")) {
        return new Response(
          JSON.stringify({
            items: deleted ? [] : [existing],
            total: deleted ? 0 : 7,
            page: url.includes("page=2") ? 2 : 1,
            page_size: 5,
            total_pages: deleted ? 0 : 2,
            category_counts: deleted ? [] : [{ category: "noise", count: 7 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/focus");

    const logSection = await screen.findByRole(
      "region",
      { name: "Distraction log" },
      { timeout: 5000 },
    );

    await waitFor(() => {
      expect(within(logSection).getByText("Hallway construction")).toBeInTheDocument();
    });

    // When no sessions exist at all, quick log button stays disabled
    expect(
      within(logSection).getByRole("button", { name: "Log Distraction" }),
    ).toBeDisabled();

    fireEvent.change(
      within(logSection).getByLabelText("Filter distractions by category"),
      { target: { value: "noise" } },
    );
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) => url.includes("/api/v1/distractions") && url.includes("category=noise"),
        ),
      ).toBe(true);
    });

    const nextBtn = within(logSection).getByRole("button", { name: "Next" });
    await waitFor(() => expect(nextBtn).toBeEnabled());
    fireEvent.click(nextBtn);
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (url) => url.includes("/api/v1/distractions") && url.includes("page=2"),
        ),
      ).toBe(true);
    });

    fireEvent.click(
      within(logSection).getByRole("button", { name: "Remove distraction Noise" }),
    );
    fireEvent.click(
      within(logSection).getByRole("button", { name: "Confirm Remove" }),
    );

    await waitFor(() => {
      expect(
        within(logSection).getByText("Distraction removed."),
      ).toBeInTheDocument();
    });
    expect(deleteCsrf).toBe("csrf-dist-2");
  });
});
