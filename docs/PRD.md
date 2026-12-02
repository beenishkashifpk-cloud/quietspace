# QuietSpace — Approved MVP PRD & Scope Addendum

> **Source of Truth:** The original project master specification (`Pasted text.md`) remains unmodified. This document records the approved MVP architectural clarifications, schema refinements, and vertical-slice plan agreed before implementation.

## Approved MVP Scope & Architectural Decisions

1. **Architecture Simplicity:**
   - Monorepo with `frontend/`, `backend/`, and `docs/`.
   - 3-layer backend (`api/v1` routers → `services` → `models`) without unnecessary repository abstraction layers, Redis, Celery, or microservices.
   - Native PostgreSQL 16 on Windows for local development (replacing Docker Compose locally due to WSL/Virtual Machine Platform constraints; SQLite is never used as a substitute).

2. **Database Refinements:**
   - **6 MVP Tables:** `users`, `sessions`, `tasks`, `goals`, `focus_sessions`, `distractions`.
   - `weekly_reports` caching table is excluded for MVP; reports are computed live from indexed PostgreSQL queries.
   - **Cross-User Ownership Integrity:** Composite foreign keys (`focus_sessions (task_id, user_id) -> tasks (id, user_id)` with PostgreSQL 15+ `ON DELETE SET NULL (task_id)` and `distractions (focus_session_id, user_id) -> focus_sessions (id, user_id) ON DELETE CASCADE`) paired with service-level `user_id` scoping.
   - **Focus Timer State & Precision:** All durations are stored in **seconds**. `focus_sessions` includes `session_type`, `paused_at`, `total_paused_seconds`, and a partial unique index `UNIQUE (user_id) WHERE status IN ('active', 'paused')`.
   - **Goals Precision:** `goals` includes `period_type` (`daily`, `weekly`, `monthly`) and `metric_type` (`focus_minutes`, `tasks_completed`, `manual`). `current_value` is used only for `manual` goals; activity-based goals compute progress dynamically inside `[start_date, end_date]` in the user's timezone.

3. **Deferred Features (Post-MVP):**
   - Dark mode UI toggle
   - PDF report export
   - Email verification / SMTP password-reset links
   - AI chatbot or AI-generated recommendations
   - Fake/illustrative testimonials (strictly excluded)

## Vertical-Slice Roadmap (10–12 Weeks)

- **Slice 0:** Foundation setup (FastAPI + `/api/v1/health`, Alembic config, Vite + React + Tailwind shell, docs, smoke tests)
- **Slice 1:** Authentication, server-managed `HttpOnly` cookie sessions, CSRF & rate limiting
- **Slice 2:** Task management CRUD & ownership isolation
- **Slice 3:** Focus timer state machine (pause/resume/stop/complete & refresh recovery)
- **Slice 4:** Distraction tracking linked to focus sessions
- **Slice 5:** Goals management with real activity-backed progress
- **Slice 6:** Focus Intelligence Engine & User Dashboard
- **Slice 7:** Weekly productivity reports & Calendar views
- **Slice 8:** User profile, timezone settings & password-confirmed account deletion
- **Slice 9:** Public landing page, SEO, Playwright E2E suite & deployment prep
