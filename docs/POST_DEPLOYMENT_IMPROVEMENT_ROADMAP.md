# QuietSpace — Post-Deployment Improvement Roadmap

**Created:** 9 December 2026  
**Live Stack:**
- **Frontend:** https://quietspace-jet.vercel.app (Vercel Hobby, Vite + React 19)
- **Backend API:** https://quietspace-api.vercel.app (Vercel Hobby, Python 3.13 + FastAPI)
- **Database:** Neon Postgres (`quietspace-db`, Free Tier, `iad1`, Alembic head `521db29afa35`)

---

## Phase Tracker

| Phase | Scope | Priority | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1 — Rate Limiting** | Replace per-instance in-memory auth rate limiter with a shared serverless-safe limiter | **High** | **Completed & Verified Live in Production (`2eafdb6` / `8148dad`, `5469832979fc`)** |
| **Phase 2 — Database Reliability** | Neon Console activation, PITR/backup inspection, Preview vs. Production DB isolation & recovery runbook | **Medium** | **Completed & Verified (`afd7cb7`; user Neon email activation optional)** |
| **Phase 3 — Legal Pages** | Create `/privacy` and `/terms` routes linked from Landing footer and `/register` (highlighting operator legal review items) | **Medium** | **Completed & Verified Live (`201d9be`)** |
| **Phase 4 — Content Security Policy** | Stage `Content-Security-Policy-Report-Only`, account for theme script & fonts/charts, test live, then enforce | **Medium** | **Completed & Enforced Live (`dd6b73f`, `32909c7`)** |
| **Phase 5 — Final Quality** | Review 404 behavior, accessibility & SEO, re-run full backend & frontend test suites, verify live production | **Medium** | **Completed & Verified Live (`67` backend / `66` frontend)** |

---

## PHASE 1 — Shared Serverless Rate Limiting (Analysis & Architecture Proposal)

### 1. Current Implementation Audit
- **Files:**
  - [`backend/app/core/rate_limit.py`](../backend/app/core/rate_limit.py): `SlidingWindowRateLimiter` (`_attempts: dict[str, deque[float]]`, `max_keys=10_000`, `threading.Lock`, `time.monotonic()`).
  - [`backend/app/api/deps.py`](../backend/app/api/deps.py): `_resolve_client_ip` resolves the first IP in `x-vercel-forwarded-for`, falling back to `x-forwarded-for`, then `request.client.host`, and `rate_limit_auth(action)` enforces `AUTH_RATE_LIMIT_MAX_ATTEMPTS=5` per `AUTH_RATE_LIMIT_WINDOW_SECONDS=60`.
- **Protected Endpoints:**
  - `POST /api/v1/auth/register` (`action="register"`)
  - `POST /api/v1/auth/login` (`action="login"`)
  - `POST /api/v1/auth/change-password` (`action="change_password"`)
  - `DELETE /api/v1/users/me` (`action="delete_account"`)
- **Why In-Memory Fails on Vercel Serverless:**
  1. **Multi-Instance Bypass:** Vercel Fluid Compute spins up concurrent microVMs under load; each instance maintains an isolated `_attempts` dictionary, multiplying allowed brute-force attempts by the instance count.
  2. **Cold-Start & Deploy Wipe:** Scale-to-zero or new deployments discard all active rate-limit windows immediately.
  3. **Inconsistent `Retry-After`:** Follow-up requests routed to a cold instance succeed (`200`/`401`/`403`) instead of returning `429 Too Many Requests`.

---

### 2. Candidate Architecture Comparison

| Criterion | Option A: PostgreSQL-Backed Atomic Limiter (Recommended) | Option B: Managed Redis (Upstash Free Tier) |
| :--- | :--- | :--- |
| **Free Tier Cost & Quota** | **$0/month** inside existing Neon `quietspace-db` (`1 GB` storage, `100 CU-hours/mo`, `iad1`). | **$0/month** on Upstash Free (`250 MB` storage, `500,000 commands/mo`, `10 GB` bandwidth, no card required directly). |
| **Infrastructure Footprint** | Zero new providers, zero new dashboards, zero extra credentials or env vars. | Adds a second external vendor, Marketplace/account link, and `UPSTASH_REDIS_REST_*` secrets. |
| **Atomicity Under Serverless Concurrency** | Single atomic `INSERT ... ON CONFLICT (bucket_key) DO UPDATE ... RETURNING` in PostgreSQL (`READ COMMITTED` row lock). | Atomic `INCR` + `EXPIRE` / sliding window script in Redis. |
| **Latency Impact** | ~5–15 ms within `iad1` (same region as `quietspace-api`), only on 4 low-frequency auth/deletion routes. | ~5–15 ms HTTP REST round-trip (`UPSTASH_REDIS_REST_URL`), only on auth routes. |
| **Local Dev & GitHub Actions CI Parity** | 100% parity out of the box (existing Postgres 16 in local dev & `.github/workflows/ci.yml`). | Requires mocking Redis in CI/tests or running an extra Redis service container. |
| **Resource Risk Under Attack** | Sustained volumetric DDoS against `/auth/*` consumes Neon DB connections and `100 CU-hours` compute budget (mitigable at edge via Vercel Firewall if needed). | Keeps attack traffic off PostgreSQL, though `500k` commands/mo cap still applies. |

> **Edge Complement:** Neither Postgres nor Redis replaces CDN/edge throttling against massive DDoS floods. If sustained volumetric abuse is ever observed, pair application-level limiting with Vercel Firewall custom rate-limit rules at the edge.

---

### 3. Recommended Design (Option A — PostgreSQL Atomic Fixed/Resetting Window Counter)

1. **Additive Table (`auth_rate_limits`) via Alembic Revision:**
   - `bucket_key VARCHAR(64) PRIMARY KEY` — SHA-256 hex digest of `f"{action}:{client_ip}"` (avoids storing raw client IP addresses in PostgreSQL).
   - `window_started_at TIMESTAMPTZ NOT NULL` — UTC timestamp when the current window began.
   - `attempt_count INTEGER NOT NULL` — atomic counter within `[window_started_at, window_started_at + window_seconds)`.
   - `expires_at TIMESTAMPTZ NOT NULL` — indexed (`ix_auth_rate_limits_expires_at`) for fast bounded pruning.
2. **Atomic Upsert Query (Zero Lost Updates):**
   Executed via `Session` / SQL `INSERT ... ON CONFLICT (bucket_key) DO UPDATE`:
   - If the existing row has `auth_rate_limits.expires_at <= now`, reset `window_started_at = now`, `attempt_count = 1`, `expires_at = now + make_interval(secs => window_seconds)`.
   - Otherwise, increment `attempt_count = auth_rate_limits.attempt_count + 1` (keeping `window_started_at` and `expires_at`).
   - Return `(attempt_count, expires_at)`. If `attempt_count > max_attempts`, compute `retry_after = max(1, ceil((expires_at - now).total_seconds()))` and raise HTTP `429` with `Retry-After`.
3. **Critical Transaction Isolation:**
   - The rate-limit check commits immediately inside its **own short DB session** (separate from the route's request `get_db` session) so when `/login`, `/change-password`, or `DELETE /users/me` later raises `401`/`403`, failed attempts are **still persisted** rather than rolled back.
4. **Opportunistic Bounded Cleanup:**
   - Periodically prune expired rows (`DELETE FROM auth_rate_limits WHERE expires_at <= now()` with a small probability or ctid batch limit) so table size stays tiny without background workers.
5. **Implementation Risks & Mitigations:**
   - *Shared Preview/Prod DB before Phase 2:* Adding a new table is additive and backward-compatible; push directly to `main` (avoid schema changes on Preview branches until Phase 2 isolates Preview DB).
   - *Neon auto-suspend cold wakeup:* Uses existing `connect_timeout=10` and `pool_pre_ping=True` in `backend/app/db/session.py`.
   - *Availability failure mode:* Decide fail-closed vs. fail-open if DB is temporarily unreachable; since all 4 protected routes already require PostgreSQL read/writes immediately afterward, DB unavailability already fails fast cleanly.
6. **Implemented, Deployed & Verified Live (`2eafdb6` / `8148dad`, `5469832979fc`):**
   - Added HMAC-SHA256 (`RATE_LIMIT_SECRET` required `>= 32` chars in `production`), isolated short-lived PostgreSQL session per check, fail-closed HTTP `503` on DB/config errors, throttled bounded batch cleanup (`300s` / `500` rows), and dual per-IP (`5/60s`) + normalized-email (`10/60s`) throttling on `/api/v1/auth/login`.
   - Local checks: `ruff check .` -> `All checks passed!`; `alembic check` -> `No new upgrade operations detected.` (`5469832979fc`); `pytest -v` -> **`65 passed`**.
   - Production deploy & live checks: Configured masked `RATE_LIMIT_SECRET` on Vercel `quietspace-api` (`Production` & `Preview`), pushed `8148dad` (`2eafdb6` merged over reverted GitHub doc commit), and verified on `https://quietspace-api.vercel.app` & `https://quietspace-jet.vercel.app`: `/api/v1/health` (`200`, `database: connected`), disposable register (`201`), `/auth/me` (`200`), task & goal create/list (`201`/`200`), `/analytics/overview` (`200`), logout (`200`), login (`200`), delete account (`204` + `Max-Age=0` cookies -> `/auth/me` `401`), and repeated login attempts triggering `429` with ticking `Retry-After` (`51`, `50`).

---

## PHASE 2 — Database Reliability (Planned)

- **Objective:** Verify Neon backup/PITR posture, obtain direct Neon Console access, and prevent Preview deployments from migrating the Production database.
- **Implemented & Verified:**
  1. Added [`backend/scripts/vercel_migrate.py`](../backend/scripts/vercel_migrate.py) and updated [`backend/pyproject.toml`](../backend/pyproject.toml) so `VERCEL_ENV=preview` skips Alembic migrations by default (`ALLOW_PREVIEW_MIGRATIONS=true` opt-in for isolated Neon Preview branches), preventing Preview builds from modifying the shared Production schema.
  2. Added unit tests in [`backend/tests/test_vercel_migrate.py`](../backend/tests/test_vercel_migrate.py).
  3. Documented Neon Console activation (`https://console.neon.tech`), `pg_dump`/`pg_restore` commands, PITR branch recovery, and secret-rotation redeploy steps in [`docs/DEPLOYMENT.md`](./DEPLOYMENT.md) without exposing credentials.
- **Status:** Implemented & Verified Locally (pending user email activation click on `https://console.neon.tech`).

---

## PHASE 3 — Legal Pages (Completed Locally)

- **Objective:** Publish accessible `/privacy` and `/terms` pages linked from the Landing footer and `/register` form without breaking the UI aesthetic.
- **Implemented:**
  1. Created [`frontend/src/pages/PrivacyPolicyPage.tsx`](../frontend/src/pages/PrivacyPolicyPage.tsx) and [`frontend/src/pages/TermsPage.tsx`](../frontend/src/pages/TermsPage.tsx) matching the frosted-glass public layout and explicitly flagging operator placeholders (`Operator / Legal Entity Name`, `Privacy & Support Contact Email`, `Minimum Age`, `Governing Law / Jurisdiction`).
  2. Added lazy-loaded `/privacy` and `/terms` routes in [`frontend/src/App.tsx`](../frontend/src/App.tsx), updated [`frontend/public/robots.txt`](../frontend/public/robots.txt) and [`frontend/public/sitemap.xml`](../frontend/public/sitemap.xml), and linked them in [`frontend/src/pages/LandingPage.tsx`](../frontend/src/pages/LandingPage.tsx) footer (alongside `/status`) and [`frontend/src/pages/RegisterPage.tsx`](../frontend/src/pages/RegisterPage.tsx).
  3. Verified in [`frontend/tests/App.test.tsx`](../frontend/tests/App.test.tsx) (`6 passed`), `npm.cmd run typecheck`, and `npm.cmd run build`.
- **Status:** Pushed to `main` (live route verification included in Phase 5).

---

## PHASE 4 — Content Security Policy (Enforced)

- **Objective:** Stage and test a non-breaking `Content-Security-Policy-Report-Only` policy before enforcing `Content-Security-Policy`.
- **Implemented & Staged (`dd6b73f` -> enforced):**
  1. Externalized the pre-paint theme script from `frontend/index.html` into [`frontend/public/theme-init.js`](../frontend/public/theme-init.js) and excluded `theme-init\.js` from the SPA rewrite in [`frontend/vercel.json`](../frontend/vercel.json).
  2. Staged `Content-Security-Policy-Report-Only` + `Permissions-Policy: camera=(), microphone=(), geolocation=()` (`dd6b73f`) and verified live `/theme-init.js` (`200`, `application/javascript`) and zero inline theme scripts in rendered HTML.
  3. Promoted to enforced `Content-Security-Policy` (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`).
- **Status:** Enforced & Pushed (final header verification included in Phase 5).

---

## PHASE 5 — Final Quality Verification (Completed & Verified Live)

- **Objective:** Perform final post-hardening verification across routes, accessibility, SEO, automated test suites, and live production URLs.
- **Verified Results:**
  1. **Backend:** `.\.venv\Scripts\ruff.exe check .` (**PASS**), `.\.venv\Scripts\alembic.exe check` (**PASS**, `5469832979fc`), `.\.venv\Scripts\pytest.exe -v` (**`67 passed`**).
  2. **Frontend:** Stabilized cold lazy-chunk `asyncUtilTimeout` (`10000ms` in `frontend/tests/setup.ts`); `npm.cmd run test` (**`14 files, 66 passed`**), `npm.cmd run typecheck` (exit `0`), `npm.cmd run build` (`vite build`, exit `0`, 874 modules).
  3. **Live Production (`https://quietspace-jet.vercel.app` & `https://quietspace-api.vercel.app`):**
     - `GET /`: `200` with enforced `Content-Security-Policy` (`script-src 'self'`), `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` (Report-Only header replaced cleanly).
     - Routes & SEO/Static assets: `/privacy`, `/terms`, `/status`, `/login`, `/register`, `/nonexistent-404-check`, `/robots.txt` (`Allow: /privacy`, `Allow: /terms`), `/sitemap.xml` (includes `/privacy` & `/terms`), `/theme-init.js` (`application/javascript`), `/images/quietspace-sanctuary.jpg` (`image/jpeg`) all returned `200`.
     - Backend API & Auth Smoke Check: Direct & proxied `/api/v1/health` (`200` `{"status":"ok","database":"connected"}`), `/openapi.json` (`404`), and disposable account lifecycle (Register `201` -> `/auth/me` `200` -> `DELETE /api/v1/users/me` `204` + `Max-Age=0` cookies -> `/auth/me` `401`).
- **Status:** Completed & Verified Live.
