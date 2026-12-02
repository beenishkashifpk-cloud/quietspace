# QuietSpace Security Architecture (Slice 1)

1. **Password Storage:** Argon2id via `argon2-cffi`. Plaintext passwords are never stored, logged, or returned.
2. **Server-Managed Sessions:** High-entropy random tokens (`secrets.token_urlsafe(32)`) are sent in `HttpOnly`, `SameSite=Lax` cookies (`Secure=True` in production). PostgreSQL stores only SHA-256 hashes (`token_hash`).
3. **Session Fixation & Revocation:** Login rotates any existing client session (`revoked_at` set on old session). Logout revokes the session row. Changing password revokes all active sessions for the user and issues a fresh session.
4. **Strict Origin & CSRF Protection:**
   - State-changing authentication endpoints validate `Origin` (or `Referer` when `Origin` is absent) strictly against explicitly configured `CORS_ORIGINS` (never trusting arbitrary `Host` headers, userinfo URLs, or requests missing both `Origin` and `Referer`—all fail with `403 Forbidden`).
   - Cookie-authenticated state-changing endpoints additionally require an `X-CSRF-Token` header verified in constant time against PostgreSQL `sessions.csrf_token`.
5. **Mass Assignment Prevention:** Pydantic request schemas set `extra="forbid"` so unexpected fields (`role`, `is_active`, `id`) are rejected.
6. **Rate Limiting (Single-Process MVP):**
   - Sliding-window per-IP rate limiting protects `/auth/login`, `/auth/register`, and `/auth/change-password` (`429 Too Many Requests` with `Retry-After`).
   - **Documented MVP Limitations:** Attempts are stored in Python process memory (`SlidingWindowRateLimiter`), so counts reset when the server restarts and are not shared across multiple Uvicorn workers or horizontal instances. IP keys use `request.client.host`, which assumes direct local connections or a single trusted reverse proxy configuration before production scaling.
7. **Generic Login Errors & Timing Consistency:** Wrong password and unknown email return the identical `"Invalid email or password."` message, and missing-user login checks run a dummy Argon2id verification.
8. **Frontend Outage Handling:** `AuthContext` treats only HTTP `401` as unauthenticated; network failures and `5xx` responses surface an error state with a manual retry control instead of silently redirecting users to `/login`.
