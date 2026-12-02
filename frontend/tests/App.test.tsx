import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";

function renderApp(initialPath = "/") {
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

describe("QuietSpace Foundation Health", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows loading state and then renders connected health status", async () => {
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

    renderApp("/");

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

    renderApp("/");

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

    renderApp("/");

    await waitFor(() => {
      expect(screen.getByText(/Backend API unreachable/i)).toBeInTheDocument();
    });
  });
});
