# QuietSpace — Chunk-Based Implementation Roadmap

**Last Updated:** 3 December 2026  
**Repository:** `https://github.com/beenishkashifpk-cloud/quietspace`  
**Execution Model:** One chunk at a time (`Implement → Test → Fix → Verify → Document → Commit → Push`).

---

## Completed Foundation & Slices (Pre-Roadmap)

- **Slice 0 — Project Foundation (`62054a0`):** Monorepo, FastAPI `/api/v1/health`, PostgreSQL 16 + Alembic, Vite + React + TypeScript + Tailwind CSS, Vitest, Pytest, Ruff. **Status:** Completed.
- **Slice 1 — Authentication & Security (`62054a0`):** Argon2id hashing, PostgreSQL `users` & `sessions` (`59c299cbdf1a`), `HttpOnly` cookies, SHA-256 `token_hash`, strict `Origin`/`Referer` + `X-CSRF-Token`, rate limiting, `AuthErrorState` retry handling. **Status:** Completed.
- **Slice 2 — Task Management (`1acc6b8`, `343678d`):** `tasks` table (`4768e1a1f513`), ownership-scoped CRUD, search/filter/sort/pagination, server-managed `completed_at`, React UI & UTC↔local datetime utils. **Status:** Completed.
- **Slice 3 Step 1 — FocusSession Model (`9a07a18`):** `focus_sessions` table (`98539b47c9f3`), PostgreSQL 16 composite FK `ON DELETE SET NULL (task_id)`, partial unique active-session index. **Status:** Completed.

---

## Chunk Roadmap

### Chunk 0 — Slice 3 Backend Checkpoint, Docs & GitHub Sync
- **Status:** Completed
- **Objectives:** Verify and document Slice 3 Backend API (`focus_service.py`, `api/v1/focus.py`, `schemas/focus.py`, 34 passing backend tests) and synchronize local commits (`1acc6b8`..HEAD) to `origin/main`.
- **Dependencies:** Slice 3 Step 1 (`9a07a18`)
- **Files:** `docs/IMPLEMENTATION_ROADMAP.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/TESTING.md`, `docs/PROGRESS.md`, plus staged Slice 3 backend files.
- **Tests:** `alembic check`, `pytest -v` (34 passed), `ruff check .`, frontend `npm.cmd run test`, `npm.cmd run typecheck`.
- **Acceptance Criteria:** Docs match code, all tests & linters pass, working tree clean, pushed to `origin/main`.

### Chunk 1 — Slice 3 Frontend A: Focus Types, Time Sync Utils, Service & Hooks
- **Status:** Completed
- **Objectives:** Implement typed `/api/v1/focus` client, Zod validation (`1–240` min), server-anchored countdown math (`focusTime.ts`), TanStack Query hooks (`useFocus.ts` with `retryAuth` on `401`), `AppLayout` Focus navigation link, and `/focus` route shell.
- **Dependencies:** Chunk 0
- **Files:** `frontend/src/types/focus.ts`, `schemas/focusSchemas.ts`, `utils/focusTime.ts`, `services/focusService.ts`, `hooks/useFocus.ts`, `pages/FocusPage.tsx` (shell), `components/layout/AppLayout.tsx`, `App.tsx`, `tests/focusTime.test.ts`.
- **Tests:** `focusTime.test.ts` (server offset, paused freeze, expired 00:00 clamp, `MM:SS` formatting), existing frontend suite, `typecheck`, `build`.
- **Acceptance Criteria:** `/focus` route renders cleanly behind `ProtectedRoute`; `focusTime` calculations are pure and server-anchored.

### Chunk 2 — Slice 3 Frontend B: Focus Timer Controls, Presets, Task Picker & Refresh Recovery
- **Status:** Completed
- **Objectives:** Build `FocusTimerCard.tsx` supporting Pomodoro (`25m` / user pref), Short Break (`5m` / user pref), Long Break (`15m`), Custom (`1–240m`), optional task selector, Start/Pause/Resume/Stop (with confirmation)/Complete, refresh recovery via `GET /focus/active`, `visibilitychange` re-sync, and idempotent auto-complete at `00:00`.
- **Dependencies:** Chunk 1
- **Files:** `frontend/src/components/focus/FocusTimerCard.tsx`, `pages/FocusPage.tsx`, `tests/FocusPage.test.tsx`.
- **Tests:** Timer lifecycle, pause/resume freeze, refresh recovery (active/paused/expired), auto-complete at zero, duplicate completion resilience, error & `401` handling.
- **Acceptance Criteria:** Timer never drifts under tab throttling and stays synchronized with backend timestamps.

### Chunk 3 — Slice 3 Frontend C: Focus History, Filters, Pagination & Delete Dialog
- **Status:** Completed
- **Objectives:** Build `FocusHistoryList.tsx` and `DeleteSessionDialog.tsx` with session-type/status filters, pagination, local timestamps, loading/empty/error states, and `204` delete confirmation; finalize Slice 3 docs.
- **Dependencies:** Chunk 2
- **Files:** `frontend/src/components/focus/FocusHistoryList.tsx`, `DeleteSessionDialog.tsx`, `pages/FocusPage.tsx`, `tests/FocusPage.test.tsx`, `docs/PROGRESS.md`, `docs/TESTING.md`.
- **Tests:** Full Vitest suite, `typecheck`, `build`, backend `pytest -v` & `ruff check .`.
- **Acceptance Criteria:** Complete Focus Timer experience works end-to-end; all tests pass; committed & pushed.

### Chunk 4 — Slice 4 Backend: Distraction Model, Migration & REST API
- **Status:** Completed
- **Objectives:** Implement `Distraction` model (`distractions` table with composite FK `(focus_session_id, user_id) -> focus_sessions(id, user_id) ON DELETE CASCADE` and 8 approved categories), Alembic migration, schemas, service, and endpoints (`POST /api/v1/focus/{session_id}/distractions`, `GET /api/v1/distractions`, `DELETE /api/v1/distractions/{distraction_id}`).
- **Dependencies:** Chunk 0
- **Files:** `backend/app/models/distraction.py`, `models/{__init__,user,focus_session}.py`, `migrations/versions/<rev>_create_distractions_table.py`, `schemas/distraction.py`, `services/distraction_service.py`, `api/v1/distractions.py`, `api/v1/router.py`, `tests/test_distractions_{unit,integration}.py`, `docs/{DATABASE,API,PROGRESS}.md`.
- **Tests:** Category enum & note length validation, mass assignment rejection, cross-user session IDOR (`404`), cascade deletion, pagination/category filter, full `pytest -v`, `alembic check`, `ruff check .`.
- **Acceptance Criteria:** Distractions persist in PostgreSQL strictly scoped by user ownership.

### Chunk 5 — Slice 4 Frontend: Distraction Logging UI & History
- **Status:** Completed
- **Objectives:** Add distraction types, Zod schema, service, hooks, quick-log distraction panel on `/focus` (during/after sessions) and distraction history view/filter/delete (`/distractions` or integrated panel + nav).
- **Dependencies:** Chunks 3 & 4
- **Files:** `frontend/src/types/distraction.ts`, `schemas/distractionSchemas.ts`, `services/distractionService.ts`, `hooks/useDistractions.ts`, `components/focus/DistractionLogger.tsx`, `pages/DistractionsPage.tsx` (or `/focus` + `/distractions`), `AppLayout.tsx`, `App.tsx`, `tests/DistractionsPage.test.tsx`, docs.
- **Tests:** Category selection, notes validation, CSRF mutation, history filtering, delete confirmation, loading/empty/error states.
- **Acceptance Criteria:** Users can log and manage distractions linked to focus sessions seamlessly.

### Chunk 6 — Slice 5 Backend: Goals Model, Migration & Activity-Backed API
- **Status:** Completed
- **Objectives:** Implement `Goal` model (`period_type`: `daily | weekly | monthly`, `metric_type`: `focus_minutes | tasks_completed | manual`, `target_value`, `current_value` for manual only, `start_date`, `end_date`, `status`: `active | completed | archived`), migration, schemas, timezone-aware dynamic progress service (computing from `focus_sessions` where `session_type='focus'` and `tasks` where `status='completed'` inside `[start_date, end_date]` in user's IANA timezone), and CRUD endpoints (`/api/v1/goals`).
- **Dependencies:** Chunk 0
- **Files:** `backend/app/models/goal.py`, `models/{__init__,user}.py`, `migrations/versions/<rev>_create_goals_table.py`, `schemas/goal.py`, `services/goal_service.py`, `api/v1/goals.py`, `api/v1/router.py`, `tests/test_goals_{unit,integration}.py`, docs.
- **Tests:** Dynamic `focus_minutes` & `tasks_completed` progress, timezone boundary tests, archived/expired behavior, manual goal updates, division-by-zero safety, IDOR (`404`), full `pytest -v`, `alembic check`, `ruff check .`.
- **Acceptance Criteria:** Goal progress reflects real persisted records without fabricated values.

### Chunk 7 — Slice 5 Frontend: Goals Management UI & Progress Cards
- **Status:** Completed
- **Objectives:** Build `/goals` page (`GoalsPage.tsx`, `GoalFormModal.tsx`, `GoalCard.tsx`, `DeleteGoalDialog.tsx`) with live progress bars, archived/expired indicators, status filtering, manual progress update control, and responsive UI.
- **Dependencies:** Chunk 6
- **Files:** `frontend/src/types/goal.ts`, `schemas/goalSchemas.ts`, `services/goalService.ts`, `hooks/useGoals.ts`, `components/goals/*`, `pages/GoalsPage.tsx`, `AppLayout.tsx`, `App.tsx`, `tests/GoalsPage.test.tsx`, docs.
- **Tests:** Create/edit/archive/delete goals, manual progress updates, loading/empty/error states, `typecheck`, `build`.
- **Acceptance Criteria:** Goals CRUD and real-data progress indicators pass all tests.

### Chunk 8 — Slice 6 Backend: Focus Intelligence Engine & Analytics API
- **Status:** Completed
- **Objectives:** Implement timezone-aware analytics service computing all 12 core metrics strictly from PostgreSQL (`total_focus_seconds`, `average_session_seconds`, `daily/weekly/monthly_focus_seconds`, `task_completion_rate`, `goal_completion_rate`, `most_productive_hour_window`, `most_common_distraction`, `focus_consistency_days`, `week_over_week_comparison` with insufficient-data handling, `planned_vs_completed_tasks`) and expose `/api/v1/analytics/{overview,daily,weekly,monthly,distractions}`.
- **Dependencies:** Chunks 4 & 6
- **Files:** `backend/app/schemas/analytics.py`, `services/analytics_service.py`, `api/v1/analytics.py`, `api/v1/router.py`, `tests/test_analytics_{unit,integration}.py`, `docs/API.md`, `docs/PRD.md`, `docs/PROGRESS.md`.
- **Tests:** Empty dataset safety (no division by zero), timezone boundary & DST checks, break exclusion (`session_type='focus'` only), cancelled task exclusion rules, incomplete current week / missing baseline week comparison handling, user isolation.
- **Acceptance Criteria:** Every metric matches mathematical definitions over real PostgreSQL rows.

### Chunk 9 — Slice 6 Frontend: Dashboard & Focus Intelligence Analytics (Recharts)
- **Status:** Completed
- **Objectives:** Install `recharts`, build the real-data **Dashboard** (`/app` integrating today's date, welcome greeting, task KPIs, active goals, focus today/weekly, recent sessions, quick-add task, start-focus CTA, and productivity chart) and **Analytics & Weekly Reports** (`/analytics` with daily/weekly/monthly trend charts, historical week switcher, distraction breakdown, and metric definitions).
- **Dependencies:** Chunks 3, 5, 7, 8
- **Files:** `frontend/package.json` (`recharts`), `types/analytics.ts`, `services/analyticsService.ts`, `hooks/useAnalytics.ts`, `components/dashboard/*`, `components/analytics/*`, `pages/DashboardPage.tsx`, `pages/AnalyticsPage.tsx`, `AppLayout.tsx`, `App.tsx`, `tests/{DashboardPage,AnalyticsPage,AuthFlow}.test.tsx`, docs.
- **Tests:** Real-data rendering, empty dataset messaging, historical week switching, loading/error states, preserving auth flow tests, `typecheck`, `build`.
- **Acceptance Criteria:** Zero hardcoded/fake analytics; responsive Recharts charts; all tests pass.

### Chunk 10 — Slice 7: User Profile, Timezone Settings, Account Deletion & Calendar
- **Status:** Completed
- **Objectives:** Implement backend `GET/PATCH/DELETE /api/v1/users/me` (name, email update with current-password check, IANA timezone, preferred focus/break minutes, password-confirmed hard account deletion inside DB transaction + cookie clearing) + frontend `/settings` (`SettingsPage.tsx` integrating change password + deletion confirmation) and clean `/calendar` (`CalendarPage.tsx` Daily/Weekly/Monthly due-date task view via `GET /tasks?due_from=...&due_to=...`).
- **Dependencies:** Chunk 9
- **Files:** `backend/app/schemas/user.py`, `services/user_service.py`, `api/v1/users.py`, `api/v1/router.py`, `tests/test_users_integration.py`, `frontend/src/pages/{SettingsPage,CalendarPage}.tsx`, `AppLayout.tsx`, `App.tsx`, `tests/{SettingsPage,CalendarPage}.test.tsx`, docs.
- **Tests:** Profile update, timezone update immediately shifting analytics boundaries, password-confirmed account deletion cascading across all 6 tables, calendar date-range views.
- **Acceptance Criteria:** Full profile/settings/account deletion and calendar planning integrated and verified.

### Chunk 11 — Slice 8: Public Landing Page, SEO, Custom 404 & Accessibility Polish
- **Status:** Completed
- **Objectives:** Replace the temporary `/` health-status page with a clean, distinctive, accessible QuietSpace landing page (navbar, hero, features overview, how it works, honest UI preview, FAQ, footer, login/register CTAs — zero fake testimonials/metrics), custom 404 page, `robots.txt`, `sitemap.xml`, Open Graph meta tags, `noindex` handling on private routes, and `/status` route for live health probing.
- **Dependencies:** Chunk 10
- **Files:** `frontend/public/{robots.txt,sitemap.xml}`, `frontend/index.html`, `pages/{LandingPage,NotFoundPage,StatusPage}.tsx`, `App.tsx`, `tests/{LandingPage,App}.test.tsx`.
- **Tests:** Landing page accessibility & links, 404 route, health status tests, `typecheck`, `build`.
- **Acceptance Criteria:** Complete cohesive SaaS public + private experience.

### Chunk 12 — Slice 9: Deployment Readiness, Full E2E Verification & Final Docs
- **Status:** Completed
- **Objectives:** Prepare production deployment configuration (`frontend/vercel.json` proxy rewrite for same-origin `SameSite=Lax` cookies + optional `VITE_API_BASE_URL`, `backend/Dockerfile`, `render.yaml` / `docs/DEPLOYMENT.md`), finalize `README.md`, `docs/{PRD,DATABASE,API,SECURITY,TESTING,PROGRESS,IMPLEMENTATION_ROADMAP}.md`, run complete backend + frontend + migration + build + live server/browser verification, and push final state to `origin/main`.
- **Dependencies:** Chunk 11
- **Files:** `frontend/vercel.json`, `backend/Dockerfile`, `render.yaml`, `.env.example`, `README.md`, `docs/*.md`.
- **Tests:** Complete `pytest -v`, `ruff check .`, `alembic check`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`, plus live server/browser verification.
- **Acceptance Criteria:** Every MVP acceptance item verified with evidence and pushed to GitHub.
