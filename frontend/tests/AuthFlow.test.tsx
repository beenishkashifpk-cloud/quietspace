import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";

function renderApp(initialPath: string) {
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

describe("QuietSpace Slice 1 Authentication UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("redirects unauthenticated users from /app to /login", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ detail: "Authentication required." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderApp("/app");

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
  });

  it("shows validation messages on register form and registers cleanly", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(JSON.stringify({ detail: "Authentication required." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/auth/register")) {
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-abc" }),
          {
            status: 201,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/register");

    await waitFor(
      () => {
        expect(
          screen.getByRole("heading", { name: /Create your account/i }),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /Create account/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Name must be at least 2 characters/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: "Alex Rivera" },
    });
    fireEvent.change(screen.getByLabelText(/^Email$/i), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "StrongPass123" },
    });
    fireEvent.change(screen.getByLabelText(/Confirm password/i), {
      target: { value: "StrongPass123" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create account/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Signed in as Alex Rivera/i)).toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    expect(window.localStorage.length).toBe(0);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/register",
      expect.objectContaining({ credentials: "include", method: "POST" }),
    );
  });

  it("displays login errors, logs in, and sends X-CSRF-Token on logout", async () => {
    let loggedIn = false;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        if (!loggedIn) {
          return new Response(JSON.stringify({ detail: "Authentication required." }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-xyz" }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/v1/auth/login")) {
        const body = JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body ?? "{}"));
        if (body.password === "WrongPass123") {
          return new Response(JSON.stringify({ detail: "Invalid email or password." }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        loggedIn = true;
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-xyz" }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      if (url.includes("/api/v1/auth/logout")) {
        loggedIn = false;
        return new Response(JSON.stringify({ message: "Logged out successfully." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/login");

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.change(screen.getByLabelText(/^Email$/i), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "WrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Invalid email or password/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: "StrongPass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Signed in as Alex Rivera/i)).toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    fireEvent.click(screen.getByRole("button", { name: /Sign out/i }));

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    const logoutCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/api/v1/auth/logout"),
    );
    expect(logoutCall).toBeDefined();
    const logoutHeaders = logoutCall?.[1]?.headers as Headers;
    expect(logoutHeaders.get("X-CSRF-Token")).toBe("csrf-xyz");
  });

  it("shows error state with retry instead of redirecting on network error in ProtectedRoute", async () => {
    let shouldFail = true;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        if (shouldFail) {
          throw new Error("Network error");
        }
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-recovered" }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/app");

    await waitFor(
      () => {
        expect(
          screen.getByText(/Could not verify authentication status/i),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.queryByRole("heading", { name: /Welcome back/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Unable to reach the QuietSpace server/i)).toBeInTheDocument();

    shouldFail = false;
    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Signed in as Alex Rivera/i)).toBeInTheDocument();
      },
      { timeout: 10000 },
    );
  });

  it("shows server error state instead of redirecting on HTTP 500 in ProtectedRoute", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Internal server error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderApp("/app");

    await waitFor(
      () => {
        expect(
          screen.getByText(/Unable to verify your session \(server returned HTTP 500\)/i),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.queryByRole("heading", { name: /Welcome back/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
  });

  it("shows session-check error state with retry on GuestOnlyRoute when backend fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Backend down"));

    renderApp("/login");

    await waitFor(
      () => {
        expect(
          screen.getByText(/Could not verify authentication status/i),
        ).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
  });

  it("toggles password visibility on login and collapses/expands workspace sidebar without polluting localStorage", async () => {
    let authenticated = false;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        if (!authenticated) {
          return new Response(JSON.stringify({ detail: "Authentication required." }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-shell" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/auth/login")) {
        authenticated = true;
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-shell" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/login");

    const pwdInput = await screen.findByLabelText(/^Password$/i);
    expect(pwdInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: /Show password/i }));
    expect(pwdInput).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: /Hide password/i }));
    expect(pwdInput).toHaveAttribute("type", "password");

    fireEvent.change(screen.getByLabelText(/^Email$/i), {
      target: { value: "alex@example.com" },
    });
    fireEvent.change(pwdInput, { target: { value: "StrongPass123" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    const collapseBtn = await screen.findByRole("button", { name: /Collapse sidebar/i });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole("button", { name: /Expand sidebar/i })).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
    window.sessionStorage.clear();
  });

  it("clears cached non-auth workspace queries on logout while keeping localStorage clean", async () => {
    let loggedIn = true;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        if (!loggedIn) {
          return new Response(JSON.stringify({ detail: "Authentication required." }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-clear" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/auth/logout")) {
        loggedIn = false;
        return new Response(JSON.stringify({ message: "Logged out." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    window.history.pushState({}, "", "/account");
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(["tasks", { page: 1 }], { items: [{ id: "t-secret" }] });

    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    );

    const signOutBtn = await screen.findByRole("button", { name: /Sign out/i });
    fireEvent.click(signOutBtn);

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: /Welcome back/i })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(queryClient.getQueryData(["tasks", { page: 1 }])).toBeUndefined();
    expect(window.localStorage.length).toBe(0);
  });
});
