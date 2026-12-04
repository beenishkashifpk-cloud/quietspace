import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmationDialog,
  EmptyState,
  FeedbackBanner,
  Input,
  Modal,
  ProgressBar,
  ProgressRing,
  SegmentedControl,
  Select,
  SkeletonCard,
  StatCard,
  Textarea,
  Toggle,
} from "../src/components/ui";
import { ThemeProvider, useTheme } from "../src/context/ThemeContext";
import { useChartTheme } from "../src/hooks/useChartTheme";

function ChartThemeHarness() {
  const { toggleTheme } = useTheme();
  const palette = useChartTheme();
  return (
    <div>
      <span data-testid="accent">{palette.accent}</span>
      <span data-testid="grid">{palette.gridStroke}</span>
      <button type="button" onClick={toggleTheme}>
        Switch palette
      </button>
    </div>
  );
}

function InteractiveControlsHarness() {
  const [selected, setSelected] = useState("pending");
  const [overdue, setOverdue] = useState(false);
  const [tab, setTab] = useState<"daily" | "weekly" | "monthly">("daily");

  return (
    <div>
      <Input label="Task title" placeholder="Draft specification" />
      <Input label="Email" error="Invalid email address" defaultValue="bad" />
      <Textarea label="Notes" hint="Optional reflection" />
      <Select
        label="Status"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        <option value="pending">Pending</option>
        <option value="completed">Completed</option>
      </Select>
      <Toggle
        label="Overdue tasks only"
        checked={overdue}
        onChange={setOverdue}
      />
      <SegmentedControl
        ariaLabel="Granularity"
        value={tab}
        onChange={setTab}
        options={[
          { value: "daily", label: "Daily" },
          { value: "weekly", label: "Weekly" },
          { value: "monthly", label: "Monthly" },
        ]}
      />
      <span data-testid="state">
        {selected}|{String(overdue)}|{tab}
      </span>
    </div>
  );
}

describe("UI Component Primitives", () => {
  it("handles Button variants, loading state, and disabled clicks", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Save
      </Button>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="danger" loading onClick={onClick}>
        Saving
      </Button>,
    );
    const busyButton = screen.getByRole("button", { name: "Saving" });
    expect(busyButton).toBeDisabled();
    expect(busyButton).toHaveAttribute("aria-busy", "true");
    fireEvent.click(busyButton);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("wires Input, Textarea, Select, Toggle, and SegmentedControl keyboard nav cleanly", () => {
    render(<InteractiveControlsHarness />);

    const email = screen.getByLabelText("Email");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email address");

    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "completed" },
    });
    fireEvent.click(screen.getByLabelText(/Overdue tasks only/i));
    expect(screen.getByLabelText(/Overdue tasks only/i)).toBeChecked();

    const dailyTab = screen.getByRole("tab", { name: "Daily" });
    expect(dailyTab).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(dailyTab, { key: "ArrowRight" });
    expect(screen.getByTestId("state")).toHaveTextContent("completed|true|weekly");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Weekly" }), { key: "End" });
    expect(screen.getByTestId("state")).toHaveTextContent("completed|true|monthly");
  });

  it("renders ProgressBar, ProgressRing, StatCard, Card, Badge, EmptyState, SkeletonCard, and FeedbackBanner", () => {
    const onRetry = vi.fn();
    render(
      <div>
        <StatCard
          label="Today's Focus"
          value="95m"
          hint="This week: 4h"
          delta="+15%"
          deltaTone="success"
        />
        <StatCard label="Loading metric" value="0" loading />
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
            <Badge tone="accent" dot>
              Active
            </Badge>
          </CardHeader>
          <CardContent>
            <ProgressBar value={125} max={100} ariaLabel="Goal completion" />
            <ProgressRing progress={50} size={120}>
              <span>12:30</span>
            </ProgressRing>
          </CardContent>
        </Card>
        <EmptyState
          illustration="focus"
          title="No sessions yet"
          description="Start your first deep-work block."
        />
        <FeedbackBanner tone="error" message="Request timed out." onRetry={onRetry} />
        <SkeletonCard rows={2} />
      </div>,
    );

    expect(screen.getByText("Today's Focus")).toBeInTheDocument();
    expect(screen.getByText("95m")).toBeInTheDocument();
    expect(screen.getByText("+15%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Goal completion" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    expect(screen.getByText("12:30")).toBeInTheDocument();
    expect(screen.getByText("No sessions yet")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("handles Modal Escape key closing and ConfirmationDialog inline & modal variants", () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <div>
        <Modal onClose={onClose} title="Create Task">
          <p>Form fields</p>
        </Modal>
        <ConfirmationDialog
          presentation="inline"
          title="Confirm stop focus session"
          description="Elapsed time will be saved."
          confirmLabel="Stop & Save"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </div>,
    );

    expect(screen.getByRole("dialog", { name: "Create Task" })).toBeInTheDocument();
    const alert = screen.getByRole("alertdialog", { name: "Confirm stop focus session" });
    expect(alert).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Stop & Save" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("provides Light and Dark chart color palettes via useChartTheme", () => {
    window.localStorage.clear();
    render(
      <ThemeProvider>
        <ChartThemeHarness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("accent")).toHaveTextContent("#5B4CE2");
    expect(screen.getByTestId("grid")).toHaveTextContent("#E4E2DA");

    fireEvent.click(screen.getByRole("button", { name: "Switch palette" }));
    expect(screen.getByTestId("accent")).toHaveTextContent("#6658E3");
    expect(screen.getByTestId("grid")).toHaveTextContent("#252A38");
    window.localStorage.clear();
  });
});
