import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { resolveApiUrl } from "../src/services/apiClient";

function renderApp(initialPath = "/status") {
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

describe("QuietSpace Foundation Health & 404 Routing", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows loading state and then renders connected health status on /status", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(JSON.stringify({ detail: "Authentication required." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ status: "ok", database: "connected" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderApp("/status");

    expect(screen.getByText(/Checking backend health/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/API Status: ok · Database: connected/i)).toBeInTheDocument();
    });
  });

  it("renders PostgreSQL unavailable message on HTTP 503", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(JSON.stringify({ detail: "Authentication required." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ status: "degraded", database: "unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderApp("/status");

    await waitFor(() => {
      expect(
        screen.getByText(/Backend reachable · PostgreSQL unavailable/i),
      ).toBeInTheDocument();
    });
  });

  it("renders backend unreachable message when network fails", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(JSON.stringify({ detail: "Authentication required." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error("Network error");
    });

    renderApp("/status");

    await waitFor(() => {
      expect(screen.getByText(/Backend API unreachable/i)).toBeInTheDocument();
    });
  });

  it("renders custom 404 NotFoundPage with noindex meta on unknown routes", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(JSON.stringify({ detail: "Authentication required." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/non-existent-route");

    expect(
      await screen.findByRole("heading", {
        name: /This page isn't in your workspace/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return Home" })).toHaveAttribute("href", "/");
    expect(
      document.querySelector('meta[name="robots"]')?.getAttribute("content"),
    ).toBe("noindex, nofollow");
  });

  it("resolves API URLs cleanly without trailing slashes or duplicate /api prefixes", () => {
    expect(resolveApiUrl("/api/v1/health", "")).toBe("/api/v1/health");
    expect(resolveApiUrl("/api/v1/health", "https://api.example.com")).toBe(
      "https://api.example.com/api/v1/health",
    );
    expect(resolveApiUrl("/api/v1/health", "https://api.example.com/")).toBe(
      "https://api.example.com/api/v1/health",
    );
    expect(resolveApiUrl("/api/v1/tasks", "https://api.example.com/api/")).toBe(
      "https://api.example.com/api/v1/tasks",
    );
  });

  it("renders public /privacy and /terms pages with indexable metadata", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Authentication required." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderApp("/privacy");
    expect(
      await screen.findByRole("heading", { name: "Privacy Policy" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector('meta[name="robots"]')?.getAttribute("content"),
    ).toBe("index, follow");

    cleanup();
    renderApp("/terms");
    expect(
      await screen.findByRole("heading", { name: "Terms of Service" }),
    ).toBeInTheDocument();
  });
});
