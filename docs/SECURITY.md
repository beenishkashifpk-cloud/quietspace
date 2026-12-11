# QuietSpace Security Architecture

QuietSpace enforces defense-in-depth across authentication, session transport, authorization, database integrity, HTTP headers, and deployment proxy boundaries.

## 1. Password Storage & Timing Resistance
- Passwords use **Argon2id** (`argon2-cffi`). Plaintext passwords are never persisted, logged, or returned in any response.
- Minimum complexity rules (`10–128` characters, uppercase, lowercase, digit) apply on registration and password changes (`backend/app/schemas/auth.py`).
- Unknown-email login attempts execute a dummy Argon2id check (`verify_dummy_password`) and return the same generic `"Invalid email or password."` error message to prevent account enumeration.

## 2. Server-Managed Sessions & Cookies
- Raw session tokens (`secrets.token_urlsafe(32)`, 256 bits) are delivered strictly via **`HttpOnly; SameSite=Lax`** cookies (`Secure=True` when `APP_ENV=production` or `COOKIE_SECURE=true`).
- PostgreSQL stores only the 64-character **SHA-256 hex digest** (`sessions.token_hash`), never plaintext tokens.
- Auth tokens are never placed in `localStorage` or `sessionStorage`.

## 3. Session Rotation, Expiration & Revocation
- `POST /api/v1/auth/login` revokes any existing session cookie sent by the client before issuing a fresh session (prevents session fixation).
- `POST /api/v1/auth/logout` revokes the server-side `sessions` row (`revoked_at`) and deletes both cookies.
- `POST /api/v1/auth/change-password` revokes **all active sessions** across devices and rotates a new session for the active client.
- `SESSION_TTL_HOURS` defaults to `168` (7 days) and is enforced in PostgreSQL queries (`expires_at > now()`).

## 4. Strict Origin/Referer & CSRF Protection
- State-changing auth endpoints (`register`, `login`) require valid `Origin` (or strict `Referer` fallback) matching explicitly configured `CORS_ORIGINS` (`verify_origin`, rejecting missing headers, arbitrary `Host` headers, and userinfo URLs with `403 Forbidden`).
- All authenticated mutation routes (`POST`, `PATCH`, `DELETE` across tasks, focus, distractions, goals, logout, change-password, users/me) require **both** `verify_origin` **and** constant-time `X-CSRF-Token` validation against PostgreSQL `sessions.csrf_token` (`hmac.compare_digest`).

## 5. Shared Serverless Rate Limiting (PostgreSQL Atomic + HMAC-SHA256)
- **Protected Endpoints:** `/api/v1/auth/login`, `/api/v1/auth/register`, `/api/v1/auth/change-password`, and `DELETE /api/v1/users/me` enforce per-IP limits (`AUTH_RATE_LIMIT_MAX_ATTEMPTS=5` per `AUTH_RATE_LIMIT_WINDOW_SECONDS=60`), returning `429 Too Many Requests` with `Retry-After`.
- **Dual Login Account Protection:** `POST /api/v1/auth/login` additionally throttles by normalized email (`login_account` scope, `AUTH_RATE_LIMIT_ACCOUNT_MAX_ATTEMPTS=10` per `60s`) to slow distributed brute-force attacks across rotating client IPs without altering generic `401` error messages.
- **Privacy-Preserving Bucket Keys (`HMAC-SHA256`):** Client IPs (resolved from `x-vercel-forwarded-for`, `x-forwarded-for`, then socket host) and normalized emails are keyed with `HMAC-SHA256` using server-side `RATE_LIMIT_SECRET` (`backend/app/core/rate_limit.py`) before storage in `auth_rate_limits` — raw IPs and emails are never written to the table.
- **Concurrency & Transaction Isolation:** Counters increment via one atomic PostgreSQL `INSERT ... ON CONFLICT (bucket_key) DO UPDATE ... RETURNING` upsert committed inside an isolated short-lived database session so downstream `401`/`403` auth failures never roll back failed attempts.
- **Fail-Closed & Bounded Cleanup:** In `APP_ENV=production`, a missing or `< 32`-character `RATE_LIMIT_SECRET` or rate-limit storage error raises `RateLimitServiceUnavailableError` and returns **`HTTP 503`** (never bypassing rate limits). Expired rows are purged in bounded batches (`LIMIT AUTH_RATE_LIMIT_CLEANUP_BATCH_SIZE=500`) at most once per `AUTH_RATE_LIMIT_CLEANUP_INTERVAL_SECONDS=300`.
- **Live Production Verification:** Verified on `https://quietspace-api.vercel.app` / `https://quietspace-jet.vercel.app` (`2eafdb6` / `8148dad`, migration `5469832979fc`): normal registration/login/CRUD/deletion behave cleanly while exceeding 5 login attempts per 60s returns `429` with live countdown `Retry-After` headers (`51`, `50`).

## 6. Authorization, Ownership Scoping & IDOR/BOLA Protection
- Every query and mutation on tasks, focus sessions, distractions, and goals filters by `user_id == current_user.id`.
- Attempting to access or mutate another user's UUID returns `404 Not Found` (preventing cross-tenant ID enumeration).
- Cross-tenant foreign-key references are additionally enforced inside PostgreSQL 16 via composite foreign keys (`uq_tasks_id_user_id`, `uq_focus_sessions_id_user_id`).

## 7. Input Validation & Mass Assignment Prevention
- All request DTOs inherit `StrictInputModel` (`ConfigDict(extra="forbid")`), rejecting unexpected attributes (`role`, `is_active`, `user_id`, `id`) with `422 Unprocessable Content`.
- SQL queries use parameterized SQLAlchemy expressions; `search` filters escape `%` and `_` `ILIKE` wildcards (`escape_like_pattern`).
- React JSX escaping prevents reflected/stored XSS, and `apiClient.ts` handles `HttpOnly` credentials automatically.

## 8. CORS, Transport Headers & Error Hygiene
- Wildcard `*` CORS origins are rejected on startup by `Settings.validate_cors_origins`. Trailing slashes are normalized.
- Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`) apply globally in FastAPI and Vercel (`frontend/vercel.json`).
- Frontend static edge headers (`frontend/vercel.json`) additionally enforce `Permissions-Policy: camera=(), microphone=(), geolocation=()` and `Content-Security-Policy` (`script-src 'self'`, enabled by externalizing the pre-paint theme script to `/theme-init.js`).
- In production (`APP_ENV=production`), FastAPI disables `/api/docs` and `/openapi.json`, emits `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and sets `Cache-Control: no-store` on `/api/v1/auth/*` and `/api/v1/users/*` responses.
- `/api/v1/health` returns `503 {"status": "degraded", "database": "unavailable"}` without leaking SQLAlchemy/DB stack traces.

## 9. Account Deletion & Client Cache Clearing
- `DELETE /api/v1/users/me` requires current password verification and deletes Distractions -> Goals -> FocusSessions -> Tasks -> UserSessions -> User inside one ACID transaction before clearing cookies.
- Frontend `AuthContext` clears all non-auth TanStack Query caches on `logout`, `login`, and `register` and renders an explicit outage error state (`AuthErrorState`) with retry rather than silently logging out on `5xx`/network failures.
