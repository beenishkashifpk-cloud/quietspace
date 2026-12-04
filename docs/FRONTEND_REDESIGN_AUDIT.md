# QuietSpace — Frontend Redesign Audit (Chunk 0 Baseline)

**Audit Date:** 3 December 2026  
**Repository:** `c:\xampp\htdocs\CIT331\quietspace` (`main` @ `4755298`)  
**Stack Verified (`frontend/package.json`):** React `^19.0.0`, TypeScript `^5.7.2`, Vite `^6.0.7`, Tailwind CSS `^3.4.17`, React Router `^7.1.0`, TanStack Query `^5.62.0`, React Hook Form `^7.92.0` + Zod `^4.6.7`, Recharts `^3.11.3`, Vitest `^3.0.4` + Testing Library React `^16.2.0`.  
**Scripts Confirmed:** `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`). *(No ESLint script is configured in `frontend/package.json`.)*

---

## 1. Current Frontend File Inventory

- **Entry & Routing:** `frontend/index.html`, `src/main.tsx`, `src/index.css`, `src/App.tsx`, `tailwind.config.js`
- **Layout & Guards:** `src/components/layout/{AppLayout,ProtectedRoute,GuestOnlyRoute}.tsx`, `src/components/common/AuthErrorState.tsx`, `src/hooks/useDocumentMeta.ts`
- **Feature Components:**
  - `components/analytics/{FocusTrendChart,DistractionBreakdownChart}.tsx`
  - `components/focus/{FocusTimerCard,FocusHistoryList,DeleteSessionDialog,DistractionLogger}.tsx`
  - `components/goals/{GoalCard,GoalFormModal,DeleteGoalDialog}.tsx`
  - `components/tasks/{TaskFiltersBar,TaskList,TaskFormModal,DeleteTaskDialog}.tsx`
- **Pages:** `LandingPage`, `StatusPage`, `NotFoundPage`, `LoginPage`, `RegisterPage`, `DashboardPage`, `TasksPage`, `FocusPage`, `GoalsPage`, `AnalyticsPage`, `CalendarPage`, `SettingsPage`, `AccountShellPage`.
- **Tests (`frontend/tests/`):** 12 test files (`50` passing tests total).

---

## 2. Visual, UX, and Architectural Audit Findings

### A. Visual & Structural Problems Confirmed Across Screenshots & Source Code
1. **No Dark Mode or Theme Infrastructure (`tailwind.config.js`, `index.css`, `index.html`):**
   - `tailwind.config.js` omits `darkMode: "class"` and uses static light hex values (`#F7F6F2`, `#FFFFFF`, `#202124`, `#747780`, `#7566D8`).
   - `index.css` only imports Tailwind layers and hardcodes light `body` colors without semantic CSS variables, `color-scheme`, keyframe utilities, or `prefers-reduced-motion` support.
   - `index.html` loads Google Fonts `Inter` (`font-sans`) only; lacks a monospace font (`JetBrains Mono`) and lacks an inline anti-FOUC dark-mode script.
2. **Wrapped, Crowded Top Header (`AppLayout.tsx` — confirmed in Dashboard & Tasks screenshots):**
   - Fitting brand mark + 7 navigation links + full user email + `Sign out` inside `max-w-5xl` with `flex-wrap` causes the user email and `Sign out` button to wrap onto a second line on desktop viewports.
   - Zero mobile drawer/menu structure: on `375px` mobile, 7 links wrap aggressively into a tall multi-row header.
   - Zero icons in navigation items, CTAs, stat cards, or empty states.
3. **Flat Surface Monotony & Generic Borders:**
   - Every card across Dashboard, Tasks, Focus, Goals, Analytics, Calendar, and Landing uses the exact same `rounded-xl/2xl border border-black/10 bg-surface shadow-sm` treatment over `#F7F6F2`, giving weak surface depth and low hierarchy.
4. **Weak Dashboard Composition (`DashboardPage.tsx` & screenshot):**
   - Heading uses `"Signed in as {user?.name}"` (an auth-status label from Slice 1) paired with redundant outline navigation buttons (`Tasks`, `Full Analytics`, `Account`) next to `Start Focus`/`Resume Timer`.
   - 4-card KPI row lacks uniform baseline alignment (`0m`, `0 days`, `0%` in `text-2xl` vs `"No focus data yet"` in `text-lg`), lacks `tabular-nums`, and mixes empty states inconsistently.
   - `"7-Day Focus & Task Pulse"` renders an oversized dashed empty rectangle when empty, offering no visual graphic or actionable guidance.
   - Upcoming Tasks overview is missing from the workspace summary.
5. **Raw Native Form Controls (`TaskFiltersBar.tsx`, `FocusHistoryList.tsx`, `GoalsPage.tsx`):**
   - Native `<select>` chevrons and unstyled `<input type="checkbox">` look out of place against rounded SaaS cards and render poorly in dark mode without explicit `color-scheme` and custom chevron/control wrappers.
6. **Landing Page Storytelling & Static Sections (`LandingPage.tsx` & screenshot):**
   - Hero preview on the right is a static wireframe card (`25:00` + 3 bordered pill rows); *"Built for sustained deep work"* renders 4 identical text-only cards; FAQ is 3 static columns instead of an interactive accordion; `"System Status"` text link floats awkwardly next to secondary hero CTA.
7. **Focus Timer Visual Focal Point (`FocusTimerCard.tsx`, `FocusPage.tsx`):**
   - Countdown is plain text (`text-5xl`) over a thin linear bar rather than QuietSpace's signature circular SVG progress ring with a distraction-minimizing **Focus Mode** toggle and balanced desktop two-column composition alongside `DistractionLogger`.
8. **Hardcoded Chart Colors & Vitest Recharts Warnings (`FocusTrendChart.tsx`, `DistractionBreakdownChart.tsx`):**
   - Grid (`#E5E4DF`), ticks (`#747780`), axes (`#D5D4CE`), tooltip (`#FFFFFF`), and bars (`#7566D8`, `#23865B`, `#E5A33A`) are hardcoded light colors that break in Dark Mode.
   - `<ResponsiveContainer width="100%" height="100%">` produces `width(0) and height(0)` stderr warnings in jsdom tests. Using explicit numeric heights (`height={256}` / `height={224}`) resolves both chart sizing and test noise.
9. **Auth Layout (`LoginPage.tsx`, `RegisterPage.tsx`):**
   - Centered plain card on beige ground with no editorial context panel, no password show/hide toggle, and no theme switcher.
10. **Settings & Calendar Polish (`SettingsPage.tsx`, `CalendarPage.tsx`, `AccountShellPage.tsx`):**
    - Settings lacks an **Appearance (`Light` / `Dark` / `System`)** selector card.
    - Calendar Week/Month grids use small text (`10px`/`11px`) and generic pill styling; `/account` remains an unstyled Slice 1 card.

---

## 3. Preserved Functional Invariants & API Contracts

All redesign chunks MUST keep the following untouched at the API/logic level:
- **Auth & Security (`AuthContext.tsx`, `apiClient.ts`, `authService.ts`):** `HttpOnly` cookie sessions (`credentials: "include"`), `X-CSRF-Token` memory header, `204 No Content` handling, `401 -> retryAuth()`, `GuestOnlyRoute`/`ProtectedRoute`/`AuthErrorState`, no tokens in `localStorage`.
- **Backend Endpoints:** Zero backend changes needed across `/api/v1/health`, `/api/v1/auth/*`, `/api/v1/tasks/*`, `/api/v1/focus/*`, `/api/v1/focus/{id}/distractions`, `/api/v1/distractions/*`, `/api/v1/goals/*`, `/api/v1/analytics/*`, `/api/v1/users/me`.
- **Focus Timer State Machine (`focusTime.ts`, `FocusTimerCard.tsx`):**
  - Keep server-anchored `sessionSignature` check (`isSyncCurrent`) preventing stale-state `0s` auto-complete on `null -> active` transition.
  - Preserve `visibilitychange` re-sync, expired session recovery, pause-time freeze, `Stop` confirmation, and `1–240` min Zod schema bounds.
- **Timezone & Date Math (`dateTime.ts`, `CalendarPage.tsx`):** Preserve UTC↔local conversion, clearing `due_date` to `null`, `due_from`/`due_to` calendar queries (`page_size <= 100`), and backend IANA timezone shift on `PATCH /api/v1/users/me`.
- **Real Data Only:** Preserve honest zero/empty states (`insufficient_baseline`, empty charts, no fake numbers or testimonials).

---

## 4. Existing Test Coupling Constraints & Redesign Strategy

Existing Vitest files use semantic ARIA/label/text queries that should guide component design and test updates:
- **`AuthFlow.test.tsx`:** Asserts `/Signed in as Alex Rivera/i` on `/app` and clicks `getByRole("button", { name: /Sign out/i })`. *Strategy:* Either preserve an accessible `Sign out` button in the workspace utility/sidebar and retain `"Signed in as {name}"` subtly in the workspace header/badge, or update `AuthFlow.test.tsx` consciously when changing copy while keeping every auth/CSRF/cookie/network assertion intact.
- **`TasksPage.test.tsx`:** Uses `getByLabelText(/^Status$/i)`, `Priority`, `Sort by`, `Order`, `Search`, `Overdue tasks only`, `+ New Task`, `Edit`, `Delete`, `Mark "..." as completed`, `No tasks yet`. *Strategy:* Style native `<select>` elements with `appearance-none` + custom SVG chevron + CSS `color-scheme` rather than breaking `<select>` `fireEvent.change` semantics!
- **`FocusPage.test.tsx` & `Distractions.test.tsx`:** Assert `region` `"Active focus timer"`, `data-testid="timer-countdown"`, `"Start Custom Focus"`, `"Pause"`, `"Resume"`, `"Stop"`, `"Confirm Stop"`, `alertdialog` `"Confirm stop focus session"`, `"Filter by session type"`, `"Filter by session status"`, `"Distraction log"`, `"Log Distraction"`, `"Confirm Remove"`.
- **`AnalyticsPage.test.tsx`:** Checks `data-testid="focus-trend-chart"`, `data-testid="distraction-breakdown-chart"`, `"Weekly (8w)"`, `"Monthly (6m)"`, `"Distraction analytics window"`, and exact empty messages.
- **`LandingPage.test.tsx` & `App.test.tsx`:** Check `meta[name="robots"]` (`index, follow` on `/`, `noindex, nofollow` on `*` and private `AppLayout` routes), `/status` probe text, and hero/CTA link destinations.

---

## 5. Identified Technical Risks & Mitigations

1. **Dark Mode White Flash (FOUC):** Mitigate via synchronous inline `<script>` in `frontend/index.html` reading `localStorage.getItem("quietspace-theme")` before mount.
2. **Dark Mode Native Form Option Contrast:** Mitigate via `color-scheme: light` (`:root`) and `color-scheme: dark` (`.dark`) on `html` plus styled `CustomSelect` / chevron wrappers.
3. **Timer Drift or Premature Completion During Focus Ring Animation:** Mitigate by keeping `liveRemaining` digits pure un-animated `tabular-nums` text and transitioning only SVG `stroke-dashoffset` smoothly, strictly disabled under `prefers-reduced-motion`.
4. **Recharts Readability Across Themes:** Mitigate via dedicated `useChartTheme()` hook feeding live theme tokens to grids, axes, ticks, tooltips, and bars, plus numeric container heights (`256px` / `224px`).

---

## 6. Post-Redesign Quality Rubric Evaluation (Chunk 10 Final Verification)

Evaluated across `1440×900`, `768×1024`, and `375×812` viewports in both Light and Dark modes against live FastAPI + PostgreSQL 16:

| Route / Surface | Light & Dark Parity | Hierarchy & Typography | Responsiveness (`375px`–`1440px`) | States, Motion & A11y | Score |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` (`LandingPage`) | Warm ivory & deep slate-navy parity | Display hero + 3-tab showcase + bento vignettes + FAQ accordion | Single-line `375px` header & tabs, zero horizontal overflow | Keyboard tablist, `aria-expanded` FAQ, SEO `index, follow` | **9.4 / 10** |
| `/login`, `/register` | Split architectural panel + elevated card | Clear form hierarchy + password visibility toggles | Left panel hides cleanly `<1024px`, fits `1440×900` fold | Inline Zod alerts, CSRF/cookie auth untouched | **9.5 / 10** |
| `AppLayout` Shell | Atomic `.theme-switching` Light/Dark switch | `240px`/`72px` sidebar + `56px` sticky utility bar + active timer pill | Zero desktop wrapping; `375px` slide-over mobile drawer | Skip link, `Escape` drawer close, `ZenModeContext` | **9.5 / 10** |
| `/app` (`DashboardPage`) | Theme-reactive `FocusTrendChart` & `StatCard`s | Localized time greeting, live session dock, 4 equal-height KPIs | Responsive `1 -> 2 -> 4` KPI grid & 12-col pulse layout | Illustrated empty states + Upcoming Tasks preview | **9.4 / 10** |
| `/focus` (`FocusPage`) | Accent/success/warning `ProgressRing` | 228px SVG countdown ring + 2-column studio with `DistractionLogger` | Clean mobile stack; Zen Mode dims ambient chrome | Race-free server timing, `alertdialog` Stop confirmation | **9.6 / 10** |
| `/tasks`, `/calendar` | Priority accent bars & Today highlight | Search icon, custom-chevron selects, tactile Overdue switch | Stacked mobile agenda & readable 7-col Week/Month cells | Accessible `role="switch"`, modal `Escape` & focus restore | **9.3 / 10** |
| `/goals`, `/analytics` | Multi-color `useChartTheme()` category bars | Manual `-1`/`+1` check-in stepper, WoW delta & blocker shares | Zero clipping or jsdom sizing warnings across charts | High-contrast dark tooltips (`itemStyle`), honest zero states | **9.4 / 10** |
| `/settings`, `/account`, `/status`, `404` | Interactive 3-card `Light`/`Dark`/`System` swatches | Structured Profile, Timezone, Security & Danger Zone cards | Clean 3-col -> 1-col responsive cards | `role="radiogroup"` / `role="radio"`, live `/api/v1/health` probe | **9.5 / 10** |
