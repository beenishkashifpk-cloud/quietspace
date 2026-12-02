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
