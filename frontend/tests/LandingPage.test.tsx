import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

describe("QuietSpace Slice 8 LandingPage & SEO Meta", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders accessible public landing page for guests with visuals, concise CTAs, and indexable metadata", async () => {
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

    renderApp("/");

    expect(
      await screen.findByRole("heading", {
        name: /Design your time\. Protect your focus\. Achieve more\./i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "Start Focusing Today" }),
    ).toHaveAttribute("href", "/register");
    expect(
      screen.getByRole("link", { name: "Sign in to Workspace" }),
    ).toHaveAttribute("href", "/login");
    expect(
      screen.getByRole("heading", { name: "Built for sustained deep work" }),
    ).toBeInTheDocument();
    expect(
      screen.getByAltText(/Minimalist QuietSpace desk dial/i),
    ).toHaveAttribute("src", "/images/quietspace-sanctuary.jpg");
    expect(
      screen.getByAltText(/Isometric frosted indigo focus bars/i),
    ).toHaveAttribute("src", "/images/quietspace-rhythm.jpg");
    expect(
      screen.getByRole("heading", { name: "Frequently Asked Questions" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector('meta[name="robots"]')?.getAttribute("content"),
    ).toBe("index, follow");
  });

  it("shows Open Workspace CTA on / when authenticated and sets noindex on private workspace", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({
            user: {
              id: "11111111-1111-1111-1111-111111111111",
              name: "Alex Rivera",
              email: "alex@example.com",
              timezone: "UTC",
              preferred_focus_minutes: 25,
              preferred_break_minutes: 5,
              created_at: "2026-12-02T00:00:00Z",
            },
            csrf_token: "csrf-land-1",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/");

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: /Open Workspace \(Alex Rivera\)/i }),
      ).toHaveAttribute("href", "/app");
    });

    renderApp("/settings");
    await waitFor(() => {
      expect(
        document.querySelector('meta[name="robots"]')?.getAttribute("content"),
      ).toBe("noindex, nofollow");
    });
  });

  it("switches interactive hero showcase tabs and toggles accessible FAQ accordion items", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Authentication required." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderApp("/");

    expect(await screen.findByText("17:00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Tasks & Horizon" }));
    expect(screen.getByText("Priority Queue")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Intelligence" }));
    expect(screen.getByText(/7-Day Focus Pulse/i)).toBeInTheDocument();

    const secondFaqButton = screen.getByRole("button", {
      name: /How are my account credentials and workspace sessions secured\?/i,
    });
    expect(secondFaqButton).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(secondFaqButton);
    expect(secondFaqButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Argon2id hashing/i)).toBeInTheDocument();
  });

  it("supports live interactive Pomodoro demo countdown, presets, blocker log, and quick-add task", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Authentication required." }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    renderApp("/");
    expect(await screen.findByText("17:00")).toBeInTheDocument();

    vi.useFakeTimers();

    fireEvent.click(screen.getByRole("button", { name: "Deep 50m" }));
    expect(screen.getByText("50:00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Start Demo/i }));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText("49:58")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    fireEvent.click(screen.getByRole("button", { name: "Log Blocker" }));
    expect(screen.getByText(/1 blocker/i)).toBeInTheDocument();

    vi.useRealTimers();

    fireEvent.click(screen.getByRole("tab", { name: "Tasks & Horizon" }));
    const input = screen.getByLabelText("Add interactive preview task");
    fireEvent.change(input, { target: { value: "Ship interactive hero" } });
    fireEvent.submit(input.closest("form")!);
    expect(screen.getByText("Ship interactive hero")).toBeInTheDocument();
  });
});
