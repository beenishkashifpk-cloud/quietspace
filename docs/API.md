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
