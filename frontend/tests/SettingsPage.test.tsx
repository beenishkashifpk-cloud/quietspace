import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";

function renderApp(initialPath = "/settings") {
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

describe("QuietSpace Slice 7 SettingsPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates IANA timezone & email confirmation, updates profile, and changes password", async () => {
    let currentUser = { ...sampleUser };
    const patchCalls: Array<{ body: Record<string, unknown>; csrf: string | null }> = [];
    const pwCalls: Array<{ body: Record<string, unknown>; csrf: string | null }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({ user: currentUser, csrf_token: "csrf-set-1" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/users/me") && init?.method === "PATCH") {
        const body = JSON.parse(String(init.body));
        patchCalls.push({
          body,
          csrf: new Headers(init.headers).get("X-CSRF-Token"),
        });
        currentUser = {
          ...currentUser,
          ...(body.name ? { name: body.name } : {}),
          ...(body.email ? { email: body.email } : {}),
          ...(body.timezone ? { timezone: body.timezone } : {}),
          ...(body.preferred_focus_minutes
            ? { preferred_focus_minutes: body.preferred_focus_minutes }
            : {}),
          ...(body.preferred_break_minutes
            ? { preferred_break_minutes: body.preferred_break_minutes }
            : {}),
        };
        return new Response(JSON.stringify(currentUser), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/auth/change-password") && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        pwCalls.push({
          body,
          csrf: new Headers(init.headers).get("X-CSRF-Token"),
        });
        return new Response(
          JSON.stringify({ user: currentUser, csrf_token: "csrf-set-2" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/settings");

    const profileSection = await screen.findByRole(
      "region",
      { name: "Profile and focus preferences" },
      { timeout: 5000 },
    );

    // Invalid IANA timezone triggers client-side validation error
    fireEvent.change(within(profileSection).getByLabelText("IANA Timezone"), {
      target: { value: "Mars/Base" },
    });
    fireEvent.click(within(profileSection).getByRole("button", { name: "Save Profile" }));
    expect(
      await within(profileSection).findByText(
        /Enter a valid IANA timezone/i,
      ),
    ).toBeInTheDocument();

    // Update name, timezone, preferences & email (requires current password when email changes)
    fireEvent.change(within(profileSection).getByLabelText("Full name"), {
      target: { value: "Alex Mercer" },
    });
    fireEvent.change(within(profileSection).getByLabelText("Email address"), {
      target: { value: "mercer@example.com" },
    });
    fireEvent.change(within(profileSection).getByLabelText("IANA Timezone"), {
      target: { value: "America/New_York" },
    });
    fireEvent.change(
      within(profileSection).getByLabelText("Default Focus Duration (1–180 min)"),
      { target: { value: "50" } },
    );

    // Submitting without current password shows inline validation error
    fireEvent.click(within(profileSection).getByRole("button", { name: "Save Profile" }));
    expect(
      await within(profileSection).findByText(
        "Current password is required to change your email address.",
      ),
    ).toBeInTheDocument();

    fireEvent.change(
      within(profileSection).getByLabelText(
        "Current password (required to change email)",
      ),
      { target: { value: "StrongPass123" } },
    );
    fireEvent.click(within(profileSection).getByRole("button", { name: "Save Profile" }));

    await waitFor(() => {
      expect(
        within(profileSection).getByText("Profile and preferences saved."),
      ).toBeInTheDocument();
    });

    expect(patchCalls).toHaveLength(1);
    expect(patchCalls[0]?.csrf).toBe("csrf-set-1");
    expect(patchCalls[0]?.body).toEqual({
      name: "Alex Mercer",
      email: "mercer@example.com",
      current_password: "StrongPass123",
      timezone: "America/New_York",
      preferred_focus_minutes: 50,
      preferred_break_minutes: 5,
    });

    // Change Password form submission
    const pwSection = screen.getByRole("region", { name: "Change password" });
    fireEvent.change(within(pwSection).getByLabelText("Current password"), {
      target: { value: "StrongPass123" },
    });
    fireEvent.change(within(pwSection).getByLabelText("New password"), {
      target: { value: "NewPassWord456" },
    });
    fireEvent.change(within(pwSection).getByLabelText("Confirm new password"), {
      target: { value: "NewPassWord456" },
    });
    fireEvent.click(
      within(pwSection).getByRole("button", { name: "Update Password" }),
    );

    await waitFor(() => {
      expect(
        within(pwSection).getByText(
          "Password updated and session rotated securely.",
        ),
      ).toBeInTheDocument();
    });
    expect(pwCalls).toHaveLength(1);
    expect(pwCalls[0]?.csrf).toBe("csrf-set-1");
  });

  it("requires password and DELETE confirmation before hard-deleting account and redirecting to /login", async () => {
    let deleted = false;
    let deleteBody: Record<string, unknown> | null = null;
    let deleteCsrf: string | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/me")) {
        if (deleted) {
          return new Response(JSON.stringify({ detail: "Not authenticated" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({ user: sampleUser, csrf_token: "csrf-del-acct" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/v1/users/me") && init?.method === "DELETE") {
        deleteBody = JSON.parse(String(init.body));
        deleteCsrf = new Headers(init.headers).get("X-CSRF-Token");
        deleted = true;
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    renderApp("/settings");

    const dangerSection = await screen.findByRole(
      "region",
      { name: "Delete account" },
      { timeout: 5000 },
    );

    fireEvent.click(
      within(dangerSection).getByRole("button", { name: "Delete Account" }),
    );

    fireEvent.click(
      within(dangerSection).getByRole("button", {
        name: "Confirm Permanent Deletion",
      }),
    );
    expect(
      await within(dangerSection).findByText(
        "Current password is required to delete your account.",
      ),
    ).toBeInTheDocument();

    fireEvent.change(
      within(dangerSection).getByLabelText("Enter your current password"),
      { target: { value: "StrongPass123" } },
    );
    fireEvent.change(
      within(dangerSection).getByLabelText("Type DELETE to confirm"),
      { target: { value: "DELETE" } },
    );
    fireEvent.click(
      within(dangerSection).getByRole("button", {
        name: "Confirm Permanent Deletion",
      }),
    );

    await waitFor(
      () => {
        expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(deleteCsrf).toBe("csrf-del-acct");
    expect(deleteBody).toEqual({ current_password: "StrongPass123" });
  });

  it("switches Workspace Appearance radio cards between Light, Dark, and System", async () => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ user: sampleUser, csrf_token: "csrf-appearance" }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    renderApp("/settings");

    const appearanceRegion = await screen.findByRole(
      "region",
      { name: "Workspace appearance" },
      { timeout: 5000 },
    );

    const darkRadio = within(appearanceRegion).getByRole("radio", { name: /Dark/i });
    fireEvent.click(darkRadio);
    expect(darkRadio).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("quietspace-theme")).toBe("dark");

    const lightRadio = within(appearanceRegion).getByRole("radio", { name: /Light/i });
    fireEvent.click(lightRadio);
    expect(lightRadio).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(window.localStorage.getItem("quietspace-theme")).toBe("light");

    const systemRadio = within(appearanceRegion).getByRole("radio", { name: /System/i });
    fireEvent.click(systemRadio);
    expect(systemRadio).toHaveAttribute("aria-checked", "true");
    expect(window.localStorage.getItem("quietspace-theme")).toBeNull();
  });
});
