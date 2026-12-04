# QuietSpace — Frontend Redesign Roadmap

Sequential, chunk-based implementation plan transforming QuietSpace into a cohesive Light & Dark SaaS frontend while preserving all existing FastAPI/PostgreSQL contracts, security guarantees, and server-authoritative timing.

---

## Summary Checklist

| Chunk | Title | Status |
| :--- | :--- | :--- |
| Chunk 0 | Full Audit & Redesign Roadmap | Completed |
| Chunk 1 | Design System Foundation, Theme Context & Icon Set | Completed |
| Chunk 2 | Reusable UI Component Primitives & Unit Tests | Completed |
| Chunk 3 | Application Navigation Shell (Sidebar + Drawer) & Auth Pages | Completed |
| Chunk 4 | Public Experience (`/`, `/status`, `404`) | Completed |
| Chunk 5 | Workspace Dashboard (`/app`) | Completed |
| Chunk 6 | Focus Timer, Focus Mode & Distraction Logger (`/focus`) | Completed |
| Chunk 7 | Tasks & Calendar Planner (`/tasks`, `/calendar`) | Completed |
| Chunk 8 | Goals & Focus Intelligence Analytics (`/goals`, `/analytics`) | Completed |
| Chunk 9 | Settings, Appearance, Account & Accessibility Polish (`/settings`, `/account`) | Completed |
| Chunk 10 | Final Cross-App Visual QA, Regression Suite & Synchronization | Completed |

---

## Chunk Specifications

### Chunk 0 — Full Audit & Redesign Roadmap
- **Status:** Completed
- **Objective:** Inspect every frontend route, component, style file, and Vitest assertion; document visual defects, invariants, test couplings, and sequenced chunks without modifying UI code prematurely.
- **Exact Scope:** `git status` check, source & test audit, screenshot baseline analysis, author audit & roadmap docs.
- **Files Involved:** `docs/FRONTEND_REDESIGN_AUDIT.md`, `docs/FRONTEND_REDESIGN_ROADMAP.md`.
- **Dependencies:** Existing QuietSpace MVP (`4755298`).
- **Acceptance Criteria:** Every route, preserved backend/timer rule, and test constraint documented accurately; zero source code rewritten during audit.
- **Tests / Browser Checks:** Baseline Vitest/typecheck/build/screenshots already observed; baseline audit verified against codebase.

---

### Chunk 1 — Design System Foundation, Theme Context & Icon Set
- **Status:** Completed
- **Objective:** Establish semantic Light/Dark CSS tokens, Tailwind `darkMode: "class"` mapping, typography scale (`Inter` + `JetBrains Mono` + `tabular-nums`), motion keyframes + `prefers-reduced-motion`, zero-FOUC `index.html` script, `ThemeContext`, and crisp internal SVG icon library.
- **Exact Scope:** CSS variables for canvas/surface/elevated/subtle/borders/text/accent/status/focus/scrim/disabled, `ThemeProvider` (`light | dark | system`), `localStorage` persistence + OS media listener, SVG icon set (`frontend/src/components/icons/`).
- **Files Involved:** `frontend/index.html`, `frontend/tailwind.config.js`, `frontend/src/index.css`, `frontend/src/context/ThemeContext.tsx`, `frontend/src/App.tsx`, `frontend/src/components/icons/Icons.tsx`, `frontend/tests/ThemeContext.test.tsx`.
- **Dependencies:** Chunk 0.
- **Acceptance Criteria:** Toggling Light/Dark/System updates `.dark` class cleanly with WCAG AA contrast, zero FOUC script valid, `prefers-reduced-motion` disables motion utilities.
- **Tests Required:** `ThemeContext.test.tsx` (persistence, OS fallback, media listener), `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Verify `:root` and `.dark` computed colors load without console warnings.

---

### Chunk 2 — Reusable UI Component Primitives & Unit Tests
- **Status:** Completed
- **Objective:** Build a shared, accessible, theme-aware UI primitive library preventing ad-hoc styling across pages.
- **Exact Scope:** `Button`, `Card`, `StatCard`, `Input`, `Textarea`, `Select` (styled accessible `<select>` preserving form/change semantics), `Toggle`, `Badge`, `Tooltip`, `Modal`, `ConfirmationDialog`, `Tabs`/`SegmentedControl`, `ProgressBar`, `ProgressRing`, `EmptyState` (with custom SVG illustrations), `Skeleton`, `FeedbackBanner`, and `useChartTheme` hook.
- **Files Involved:** `frontend/src/components/ui/*.tsx`, `frontend/src/hooks/useChartTheme.ts`, `frontend/tests/uiPrimitives.test.tsx`.
- **Dependencies:** Chunk 1.
- **Acceptance Criteria:** All primitives support Light & Dark modes, `focus-visible` outlines, keyboard Escape/Tab hygiene, and loading/disabled states cleanly.
- **Tests Required:** `uiPrimitives.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect interactive focus, hover, modal, and Light/Dark contrast states.

---

### Chunk 3 — Application Navigation Shell & Auth Pages (`/login`, `/register`)
- **Status:** Completed
- **Objective:** Replace the wrapping 2-row header with a scalable desktop sidebar (`240px` expanded / `72px` collapsed) + slim `56px` utility bar (active timer indicator, theme toggle, compact user account/sign-out menu) + mobile slide-over drawer, and redesign `/login` and `/register` with an editorial split layout and password visibility toggle.
- **Exact Scope:** Refactor `AppLayout.tsx`, `ProtectedRoute.tsx`, `GuestOnlyRoute.tsx`, `AuthErrorState.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`; preserve existing CSRF/cookie/redirect security and update `AuthFlow.test.tsx` only if menu placement changes interaction steps (keeping 100% security assertions).
- **Files Involved:** `frontend/src/components/layout/{AppLayout,ProtectedRoute,GuestOnlyRoute}.tsx`, `frontend/src/components/common/AuthErrorState.tsx`, `frontend/src/pages/{LoginPage,RegisterPage}.tsx`, `frontend/tests/AuthFlow.test.tsx`.
- **Dependencies:** Chunk 2.
- **Acceptance Criteria:** Zero horizontal header wrapping on `1440px`; working collapse toggle & mobile `375px` slide-over drawer; password visibility toggle accessible; Light/Dark parity across auth & shell.
- **Tests Required:** `AuthFlow.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect `/login`, `/register`, and authenticated shell in Light/Dark at `1440×900` and `375×812`.

---

### Chunk 4 — Public Experience (`/`, `/status`, `404`)
- **Status:** Completed
- **Objective:** Transform Landing Page (`/`), Status Page (`/status`), and NotFound Page (`*`) into a cohesive commercial SaaS public presence with sticky theme-aware navbar, rich interactive static product showcase (Focus / Tasks / Analytics switcher), bento feature vignettes, connected 3-step workflow, accessible FAQ accordion, CTA band, footer, and preserved SEO/noindex rules.
- **Exact Scope:** Redesign `LandingPage.tsx`, `StatusPage.tsx`, `NotFoundPage.tsx`; keep honest copy with zero fake stats/testimonials; preserve `useDocumentMeta` rules.
- **Files Involved:** `frontend/src/pages/{LandingPage,StatusPage,NotFoundPage}.tsx`, `frontend/tests/{LandingPage,App}.test.tsx`.
- **Dependencies:** Chunk 2, Chunk 3 (public header theme toggle).
- **Acceptance Criteria:** Above-the-fold hero looks distinctive and balanced; interactive product preview tabs & FAQ accordion work via keyboard/mouse; Light & Dark modes balanced; `App.test.tsx` & `LandingPage.test.tsx` pass.
- **Tests Required:** `LandingPage.test.tsx`, `App.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect `/`, `/status`, `/404` in Light/Dark at `1440×900`, `768×1024`, `375×812`.

---

### Chunk 5 — Workspace Dashboard (`/app`)
- **Status:** Completed
- **Objective:** Elevate `/app` into a balanced daily command center with contextual greeting + local date, highlighted active-session focus dock, 4 equal-height tabular KPI `StatCard`s, Recharts 7-day activity pulse with illustrated empty state CTA, Active Goals snapshot, and Upcoming Tasks preview (fetched via `useTasksQuery({ status: "pending", sort_by: "due_date", page_size: 4 })`).
- **Exact Scope:** Refactor `DashboardPage.tsx` and update `FocusTrendChart.tsx` (`useChartTheme()` + numeric height). Maintain compatibility with `AuthFlow.test.tsx` & `AnalyticsPage.test.tsx`.
- **Files Involved:** `frontend/src/pages/DashboardPage.tsx`, `frontend/src/components/analytics/FocusTrendChart.tsx`, `frontend/tests/{AnalyticsPage,AuthFlow}.test.tsx`.
- **Dependencies:** Chunk 2, Chunk 3.
- **Acceptance Criteria:** No duplicate navbar buttons cluttering header; all 4 KPI cards share clean vertical alignment; empty state displays visual illustration + CTA; Dark/Light chart tooltips readable.
- **Tests Required:** `AnalyticsPage.test.tsx`, `AuthFlow.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect populated & empty `/app` in Light/Dark on Desktop & Mobile.

---

### Chunk 6 — Focus Timer, Focus Mode & Distraction Experience (`/focus`)
- **Status:** Completed
- **Objective:** Build QuietSpace's signature calm execution studio: circular SVG `ProgressRing` around crisp `tabular-nums` `MM:SS`, tactile mode/preset selector, task link selector, Start/Pause/Resume/Complete/Stop confirmation, subtle ambient **Zen Focus Mode toggle** (client-only dimming of outer chrome while keeping timer & distraction controls active), and streamlined 2-column desktop pairing with `DistractionLogger` & refined `FocusHistoryList` / `DeleteSessionDialog`.
- **Exact Scope:** Redesign `FocusPage.tsx`, `FocusTimerCard.tsx`, `DistractionLogger.tsx`, `FocusHistoryList.tsx`, `DeleteSessionDialog.tsx`. Zero regression in `focusTime.ts`, stale-render auto-complete guard, `visibilitychange` resync, or expired recovery.
- **Files Involved:** `frontend/src/pages/FocusPage.tsx`, `frontend/src/components/focus/*.tsx`, `frontend/tests/{FocusPage,Distractions}.test.tsx`.
- **Dependencies:** Chunk 2, Chunk 3.
- **Acceptance Criteria:** Circular progress sweeps smoothly without lagging live ticks; Focus Mode dims distraction chrome cleanly; Distraction category pills & history align cleanly in Light/Dark & mobile.
- **Tests Required:** `FocusPage.test.tsx`, `Distractions.test.tsx`, `focusTime.test.ts`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect live session start -> pause -> reload recovery -> resume -> distraction log -> complete -> delete in Light & Dark modes.

---

### Chunk 7 — Tasks & Calendar Views (`/tasks`, `/calendar`)
- **Status:** Completed
- **Objective:** Upgrade Tasks toolbar (`Custom`/styled selects, search icon, segmented `Overdue` toggle, clear filters pill), elevated task cards (priority indicator stripe, crisp badges, inline completion animation, mobile-friendly actions), polished `TaskFormModal`/`DeleteTaskDialog`, and responsive Day/Week/Month `CalendarPage` grid with clean Today indicator and stacked mobile day agenda.
- **Exact Scope:** Redesign `TasksPage.tsx`, `TaskFiltersBar.tsx`, `TaskList.tsx`, `TaskFormModal.tsx`, `DeleteTaskDialog.tsx`, `CalendarPage.tsx`.
- **Files Involved:** `frontend/src/pages/{TasksPage,CalendarPage}.tsx`, `frontend/src/components/tasks/*.tsx`, `frontend/tests/{TasksPage,CalendarPage}.test.tsx`.
- **Dependencies:** Chunk 2, Chunk 3.
- **Acceptance Criteria:** Zero native OS select chevron mismatch; `Overdue` filter tactile & clear; Calendar renders readable columns at `1440px` and responsive stacked cards at `375px` with zero horizontal overflow.
- **Tests Required:** `TasksPage.test.tsx`, `CalendarPage.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect Tasks (empty, populated, filters, modal) & Calendar (Day/Week/Month) in Light/Dark Desktop & Mobile.

---

### Chunk 8 — Goals & Focus Intelligence Analytics (`/goals`, `/analytics`)
- **Status:** Completed
- **Objective:** Redesign `GoalsPage`, `GoalCard`, `GoalFormModal`, `DeleteGoalDialog` (clearer auto-tracked vs manual check-in UI, expired/archived pills, animated bars), and `AnalyticsPage` + `DistractionBreakdownChart` (theme-reactive charts via `useChartTheme()`, clean week-over-week comparison badge, honest metric cards, distraction category proportion rows).
- **Exact Scope:** Refactor `GoalsPage.tsx`, `components/goals/*.tsx`, `AnalyticsPage.tsx`, `DistractionBreakdownChart.tsx`.
- **Files Involved:** `frontend/src/pages/{GoalsPage,AnalyticsPage}.tsx`, `frontend/src/components/goals/*.tsx`, `frontend/src/components/analytics/DistractionBreakdownChart.tsx`, `frontend/tests/{GoalsPage,AnalyticsPage}.test.tsx`.
- **Dependencies:** Chunk 2, Chunk 3, Chunk 5 (`FocusTrendChart` + `useChartTheme`).
- **Acceptance Criteria:** Zero hardcoded light hexes in Recharts; goal progress bars & manual stepper intuitive; zero Jsdom Recharts sizing warnings; all goal/analytics tests pass.
- **Tests Required:** `GoalsPage.test.tsx`, `AnalyticsPage.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect populated & empty Goals and Analytics across Daily/Weekly/Monthly tabs in Light/Dark.

---

### Chunk 9 — Settings, Account & Accessibility Sweep (`/settings`, `/account`)
- **Status:** Completed
- **Objective:** Redesign `SettingsPage.tsx` with visual 3-card **Appearance** selector (`Light`, `Dark`, `System`), structured sections (`Profile & Focus Defaults`, `Timezone`, `Security / Change Password`, `Danger Zone`), align `AccountShellPage.tsx` cleanly into the new design system, and execute an accessibility pass across all routes (landmarks, contrast, `:focus-visible`, ARIA attributes, Escape/Tab handling).
- **Exact Scope:** Redesign `SettingsPage.tsx` and `AccountShellPage.tsx`; preserve existing validation, email confirmation password check, password rotation, and transactional deletion.
- **Files Involved:** `frontend/src/pages/{SettingsPage,AccountShellPage}.tsx`, `frontend/tests/SettingsPage.test.tsx`.
- **Dependencies:** Chunk 1, Chunk 2, Chunk 3.
- **Acceptance Criteria:** Changing Appearance in Settings updates active theme immediately and persists across reloads; Danger Zone clear & safe; all keyboard navigation & contrast checks pass.
- **Tests Required:** `SettingsPage.test.tsx`, `AuthFlow.test.tsx`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Browser Checks:** Inspect `/settings` & `/account` in Light/Dark Desktop & Mobile; verify keyboard tabbing.

---

### Chunk 10 — Final Application-Wide Visual QA, Regression Verification & Git Sync
- **Status:** Completed
- **Objective:** Perform full cross-route visual & functional QA (`1440×900`, `768×1024`, `375×812` × Light & Dark × Empty/Populated/Loading/Error), score every screen on the 12-point rubric (`>= 9.0/10`), fix any remaining visual seams, run complete frontend & backend verification, update documentation (`PROGRESS.md`, `TESTING.md`, `FRONTEND_REDESIGN_ROADMAP.md`), and push safely to `origin/main`.
- **Exact Scope:** End-to-end live server + browser inspection, final test runs (`vitest`, `tsc`, `vite build`, `pytest`), doc synchronization, Git commit & push.
- **Files Involved:** Any polished UI edge fixes + `docs/{PROGRESS,TESTING,FRONTEND_REDESIGN_ROADMAP,FRONTEND_REDESIGN_AUDIT}.md`.
- **Dependencies:** Chunks 1–9.
- **Acceptance Criteria:** All screens score `>= 9.0/10` on the 12-point checklist, zero console/network/type/build errors, backend suite passes unchanged, clean `origin/main` push.
- **Tests Required:** `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`, backend `.\.venv\Scripts\pytest.exe -v`, live browser walkthrough.
- **Browser Checks:** Full Light + Dark Desktop & Mobile screenshot comparison against baseline screenshots.
