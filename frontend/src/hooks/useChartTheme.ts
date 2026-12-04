import { useMemo } from "react";
import { useTheme } from "../context/ThemeContext";

export interface ChartThemePalette {
  isDark: boolean;
  textMuted: string;
  textPrimary: string;
  gridStroke: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  cursorFill: string;
  accent: string;
  accentSoft: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  categoryPalette: string[];
}

export function useChartTheme(): ChartThemePalette {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return useMemo<ChartThemePalette>(
    () =>
      isDark
        ? {
            isDark: true,
            textMuted: "#828A9E",
            textPrimary: "#F2F3F7",
            gridStroke: "#252A38",
            tooltipBg: "#1D212D",
            tooltipBorder: "#353C4F",
            tooltipText: "#F2F3F7",
            cursorFill: "rgba(255, 255, 255, 0.04)",
            accent: "#6658E3",
            accentSoft: "rgba(102, 88, 227, 0.22)",
            success: "#42C48D",
            warning: "#EDB255",
            danger: "#F07474",
            info: "#6DAEFF",
            categoryPalette: [
              "#7C6FF0",
              "#42C48D",
              "#EDB255",
              "#6DAEFF",
              "#F07474",
              "#B388FF",
              "#38BDF8",
              "#94A3B8",
            ],
          }
        : {
            isDark: false,
            textMuted: "#6B6F7C",
            textPrimary: "#191A1F",
            gridStroke: "#E4E2DA",
            tooltipBg: "#FFFFFF",
            tooltipBorder: "#CFCBC0",
            tooltipText: "#191A1F",
            cursorFill: "rgba(91, 76, 226, 0.05)",
            accent: "#5B4CE2",
            accentSoft: "rgba(91, 76, 226, 0.14)",
            success: "#1A6E4B",
            warning: "#9A5D09",
            danger: "#C23535",
            info: "#265D9C",
            categoryPalette: [
              "#5B4CE2",
              "#1A6E4B",
              "#C27803",
              "#265D9C",
              "#C23535",
              "#7C3AED",
              "#0284C7",
              "#64748B",
            ],
          },
    [isDark],
  );
}
