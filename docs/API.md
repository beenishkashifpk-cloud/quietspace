# QuietSpace API Reference

Base prefix: `/api/v1`

## Health

- `GET /api/v1/health` — Executes `SELECT 1` against PostgreSQL. Returns `200` (`{"status": "ok", "database": "connected"}`) or `503`.

## Authentication (Slice 1)

All authenticated requests use the `HttpOnly` cookie `quietspace_session`. State-changing authenticated requests (`POST`, `PATCH`, `DELETE`) require the `X-CSRF-Token` header matching the active session's `csrf_token` and valid `Origin`/`Referer`.

- `POST /api/v1/auth/register` (`201`)
  - Body: `{"name": "Alex Rivera", "email": "alex@example.com", "password": "...", "timezone": "UTC"}`
  - Rejects duplicate email (`409`) and unknown fields (`422`).
- `POST /api/v1/auth/login` (`200`)
  - Body: `{"email": "alex@example.com", "password": "..."}`
  - Rotates existing session cookie; returns generic `401` (`"Invalid email or password."`) on failure; rate-limited (`429`).
- `GET /api/v1/auth/me` (`200`)
  - Returns `{"user": {...}, "csrf_token": "..."}` or `401`.
- `POST /api/v1/auth/logout` (`200`)
  - Requires `X-CSRF-Token`. Revokes session (`revoked_at`) in PostgreSQL and clears cookies.
- `POST /api/v1/auth/change-password` (`200`)
  - Requires `X-CSRF-Token`. Body: `{"current_password": "...", "new_password": "..."}`.
  - Verifies current password, revokes all prior sessions for the user, and rotates the current session.

## Tasks (Slice 2)

All task endpoints require authentication (`401` if unauthenticated). `POST`, `PATCH`, and `DELETE` require `X-CSRF-Token` and valid `Origin`/`Referer` (`403` otherwise). Ownership is strictly enforced (`404` when missing or owned by another user).

- `POST /api/v1/tasks` (`201`)
  - Body: `{"title": "...", "description": "... | null", "priority": "low|medium|high|urgent", "status": "pending|in_progress|completed|cancelled", "due_date": "<UTC ISO> | null"}`
  - Server-managed `completed_at` is set automatically if created with `status="completed"`.
- `GET /api/v1/tasks` (`200`)
  - Query params: `status`, `priority`, `overdue` (`true|false`), `due_from`, `due_to`, `search` (LIKE-escaped), `sort_by` (`created_at|due_date|priority|updated_at|title`), `sort_order` (`asc|desc`), `page` (`>=1`), `page_size` (`1..100`).
  - Returns `{"items": [...], "total": int, "page": int, "page_size": int, "total_pages": int}` with deterministic secondary `id` sorting.
- `GET /api/v1/tasks/{task_id}` (`200` / `404`)
- `PATCH /api/v1/tasks/{task_id}` (`200` / `404`)
  - Partial update supporting clearing `description` or `due_date` via `null`. Server sets `completed_at` on `completed` and clears it on `pending`, `in_progress`, or `cancelled`.
- `DELETE /api/v1/tasks/{task_id}` (`204 No Content` / `404`)

## Focus Sessions (Slice 3)

All focus endpoints require authentication (`401`). `POST` and `DELETE` require `X-CSRF-Token` and valid `Origin`/`Referer` (`403`). Server timestamps are the source of truth; `actual_duration` excludes paused seconds and is capped at `planned_duration`.

- `POST /api/v1/focus/start` (`201` / `409` / `404`)
  - Body: `{"session_type": "focus|short_break|long_break", "planned_duration": 60..14400 | null, "task_id": "<uuid> | null"}`.
  - Uses user preferences (`preferred_focus_minutes * 60`, `preferred_break_minutes * 60`, or `900`s for `long_break`) when `planned_duration` is omitted. Rejects concurrent active/paused sessions (`409`) and unowned `task_id` (`404`).
- `GET /api/v1/focus/active` (`200`)
  - Returns the active/paused `FocusSessionPublic` (including `elapsed_seconds`, `remaining_seconds`, `is_expired`, `server_now`, `task_title`) or `null`.
- `POST /api/v1/focus/{session_id}/pause` (`200` / `409` / `404`) — Transitions `active -> paused`.
- `POST /api/v1/focus/{session_id}/resume` (`200` / `409` / `404`) — Transitions `paused -> active`, accumulating paused seconds.
- `POST /api/v1/focus/{session_id}/stop` (`200` / `409` / `404`) — Finalizes `active|paused -> stopped`.
- `POST /api/v1/focus/{session_id}/complete` (`200` / `409` / `404`) — Idempotently finalizes `active|paused -> completed` (`409` if already `stopped`).
- `GET /api/v1/focus/sessions` (`200`) — Paginated history (`status`, `session_type`, `task_id`, `page`, `page_size`) sorted `started_at DESC, id ASC`.
- `GET /api/v1/focus/sessions/{session_id}` (`200` / `404`)
- `DELETE /api/v1/focus/sessions/{session_id}` (`204 No Content` / `409` / `404`) — Deletes `completed` or `stopped` sessions only (`409` for `active` or `paused`).

## 5. Distractions (`/api/v1/focus/{session_id}/distractions`, `/api/v1/distractions`)

Protected by session authentication; mutations enforce CSRF + strict `Origin`/`Referer`.

- `POST /api/v1/focus/{session_id}/distractions` (`201 Created` / `404`) — Logs `{ category, note? }` (`note` max `500` chars) for a focus session owned by the current user.
- `GET /api/v1/distractions` (`200 OK`) — Paginated user distractions ordered newest first; supports `category`, `focus_session_id`, `date_from`, `date_to`, `page`, `page_size`, and returns `category_counts`.
- `DELETE /api/v1/distractions/{distraction_id}` (`204 No Content` / `404`) — Permanently removes a user-owned distraction log entry.

## 6. Goals (`/api/v1/goals`)

Protected by session authentication; mutations enforce CSRF + strict `Origin`/`Referer`.

- `POST /api/v1/goals` (`201 Created`) — Creates a `daily | weekly | monthly` goal tracking `focus_minutes | tasks_completed | manual` (only `manual` accepts `current_value`).
- `GET /api/v1/goals` (`200 OK`) — Paginated goals (`status`, `period_type`, `page`, `page_size`) returning server-computed timezone-aware `current_value`, `progress_percentage`, and `is_expired`.
- `GET /api/v1/goals/{goal_id}` (`200 OK` / `404`)
- `PATCH /api/v1/goals/{goal_id}` (`200 OK` / `404` / `422`) — Updates goal properties, freezes activity snapshot when transitioning to `archived`, and blocks manual edits to `current_value` on activity-backed goals.
- `DELETE /api/v1/goals/{goal_id}` (`204 No Content` / `404`)

## 7. Analytics (`/api/v1/analytics`)

Protected read-only endpoints computing real metrics dynamically in the user's IANA timezone (breaks and active sessions excluded from focus totals; cancelled tasks excluded from completion-rate denominator; archived goals excluded from goal completion denominator).

- `GET /api/v1/analytics/overview` (`200 OK`) — Returns total/daily/weekly/monthly focus seconds, average session duration, task & goal completion rates, peak productive hour window, most common distraction, 30-day consistency & streak days, week-over-week comparison (with `insufficient_baseline` status when previous week has 0 focus time), and planned vs completed task counts.
- `GET /api/v1/analytics/daily?days=14` (`200 OK`) — Continuous daily focus, session, task, and distraction time series (`days` 1–90).
- `GET /api/v1/analytics/weekly?weeks=8` (`200 OK`) — Continuous Monday–Sunday weekly breakdown (`weeks` 1–52).
- `GET /api/v1/analytics/monthly?months=6` (`200 OK`) — Continuous calendar month breakdown (`months` 1–24).
- `GET /api/v1/analytics/distractions?days=30` (`200 OK`) — Distraction category shares, distractions per focus session, and daily trend (`days` 1–365).

## 8. User Profile & Account Deletion (`/api/v1/users/me`)

Protected by session authentication; mutations enforce CSRF + strict `Origin`/`Referer`.

- `GET /api/v1/users/me` (`200 OK`) — Returns current user profile, IANA timezone, and default focus/break durations.
- `PATCH /api/v1/users/me` (`200 OK` / `400` / `403` / `409` / `422`) — Updates `name`, `timezone` (validated IANA identifier), `preferred_focus_minutes` (`1–180`), `preferred_break_minutes` (`1–60`), and `email` (email changes require valid `current_password`).
- `DELETE /api/v1/users/me` (`204 No Content` / `403`) — Verifies `{ current_password }`, hard-deletes all user rows across `distractions`, `goals`, `focus_sessions`, `tasks`, `sessions`, and `users` inside one database transaction, and clears session/CSRF cookies.
