# QuietSpace — Final Post-Deployment Audit Report

**Audit Date:** 9 December 2026  
**Audited Environments:**
- **Frontend (Vercel Hobby):** https://quietspace-jet.vercel.app
- **Backend API (Vercel Hobby Python 3.13 / FastAPI):** https://quietspace-api.vercel.app
- **Database (Neon Postgres via Vercel Storage Free):** `quietspace-db` (`purple-cherry-93596126`, region `iad1`)
- **Repository:** `https://github.com/beenishkashifpk-cloud/quietspace` (`main`)

---

## Executive Summary & Severity Legend

No **Critical** vulnerabilities or exposed secrets were found in production. One **Medium** security bug was identified during live HTTP verification (`DELETE /api/v1/users/me` omitted `Set-Cookie` expiration headers), fixed safely in commit `14d5433`, covered by automated integration tests (`58 passed` in `pytest`), and verified live in production.

| Severity | Count | Summary |
| :--- | :--- | :--- |
| **Critical** | 0 | None found. |
| **High** | 1 | In-memory rate limiter is per-instance only under Vercel serverless execution (`backend/app/core/rate_limit.py`). |
| **Medium** | 6 | 1 fixed live (`DELETE /api/v1/users/me` cookie clearing); 5 remaining operational/compliance items (missing CSP header, Privacy Policy & Terms of Service missing, no error/uptime monitoring, Preview & Production sharing the single Neon DB, unactivated Neon Console access preventing PITR window verification). |
| **Low** | 2 | No password-reset email flow or custom domain; `/status` not linked from landing footer. |
| **Not an issue** | 8 | Verified clean: live routes, CORS/Origin checks, CSRF enforcement, `HttpOnly`/`Secure`/`SameSite=lax` cookies, `no-store` cache headers, OpenAPI lockdown, zero exposed secrets, zero 500s in logs, and `375×812` / `1440×900` UI responsiveness. |

---

## 1. Live URLs & Critical Routes Verification

### Direct Backend Probes (`https://quietspace-api.vercel.app`)
- `GET /api/v1/health`: **HTTP `200`** — `{"status":"ok","database":"connected"}` (re-verified after `14d5433`).
  - Observed headers: `strict-transport-security: max-age=31536000; includeSubDomains`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`, `vary: Origin`.
- `GET /openapi.json`: **HTTP `404`** — `{"detail":"Not Found"}`.
- `GET /api/docs`: **HTTP `404`** — `{"detail":"Not Found"}`.

### Frontend Origin & Proxy Probes (`https://quietspace-jet.vercel.app`)
- `GET /`: **HTTP `200`** (renders Landing Page; security headers include `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`).
- `GET /status`: **HTTP `200`** (renders `API Status: ok · Database: connected` via same-origin `/api/v1/health`).
- `GET /robots.txt`: **HTTP `200`**.
- `GET /sitemap.xml`: **HTTP `200`** (`5,066` bytes; points to `https://quietspace-jet.vercel.app`).
- `GET /login` & `GET /register`: **HTTP `200`**.
- `GET /nonexistent-404-route`: **HTTP `200`** (SPA renders `Route Not Found` / `This page isn't in your workspace`).
- `GET /api/v1/auth/me` (logged out): **HTTP `401`** — `{"detail":"Session is invalid or has expired."}` or `{"detail":"Authentication required."}`, with `cache-control: no-store`.

**Classification:** **Not an issue** — All public routes, SEO files, proxy API routes, SPA 404 handling, and production OpenAPI lockdown behave as intended.

---

## 2. Vercel Production Environment Variables & Deployment Settings

Inspected via Vercel Dashboard (`beenishkashifpk-6573`) without exposing secret values:

### `quietspace` (Frontend Project)
- **Production Alias:** `https://quietspace-jet.vercel.app`
- **Audited Deployment:** `45cqFDyHhsbzUJaZbQvZgHKGHCQy` (`f345241`, **Ready**)
- **Environment Variables:** None set (`VITE_API_BASE_URL` intentionally unset so `/api/:path*` uses the same-origin proxy in `frontend/vercel.json`).
- **Deployment Protection:** `Vercel Authentication` = **Standard Protection** (preview deployment URLs protected; production alias public); **Protected Sourcemaps** = **Enabled**.

### `quietspace-api` (Backend Project)
- **Production Alias:** `https://quietspace-api.vercel.app`
- **Audited Deployment:** `2nXrb3e9L6BWUWJkNoABPUC4XWse` (`f345241`, **Ready** in `18s`; later auto-deployed `14d5433` and verified live)
- **Runtime Settings:** Python `3.13` (from `backend/pyproject.toml`, `uv 0.13.9`), Fluid Compute **Enabled**, Hobby Function CPU `0.6 vCPU / 1 GB`, Region `iad1` (Washington, D.C., USA East).
- **Configured Application Variables (Production & Preview):**
  - `APP_ENV=production`
  - `APP_NAME=QuietSpace API`
  - `API_V1_PREFIX=/api/v1`
  - `COOKIE_SECURE=true`
  - `SESSION_TTL_HOURS=168`
  - `AUTH_RATE_LIMIT_MAX_ATTEMPTS=5`
  - `AUTH_RATE_LIMIT_WINDOW_SECONDS=60`
  - `CORS_ORIGINS=https://quietspace-jet.vercel.app`
- **Neon-Injected Database Variable Names (values redacted):**
  `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `POSTGRES_URL_NO_SSL`, `POSTGRES_PRISMA_URL`, `POSTGRES_USER`, `POSTGRES_HOST`, `POSTGRES_PASSWORD`, `POSTGRES_DATABASE`, `PGHOST`, `PGHOST_UNPOOLED`, `PGUSER`, `PGDATABASE`, `PGPASSWORD`, `NEON_AUTH_JWKS_URL`, `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL`, `NEON_AI_GATEWAY_BASE_URL`, `AWS_ACCESS_KEY_ID`, `AWS_ENDPOINT_URL_S3`.

### Findings
- **[Medium] Preview & Production Deployments Share One Database:** `quietspace-db` is linked with `Allowed Environments: All environments` and `quietspace-api` sets the same `DATABASE_URL` / `DATABASE_URL_UNPOOLED` for Production and Preview. Because `[tool.vercel.scripts] build = "python -m alembic upgrade head"` runs on every deployment, a Preview branch with schema changes would migrate the shared production database unless isolated.
  - *Recommended fix:* Enable Neon branching for Preview deployments or restrict `quietspace-db` / Alembic migrations on Preview branches.
- **[Not an issue] Protected Sourcemaps & Standard Deployment Protection:** Frontend sourcemaps are protected and preview URLs require Vercel authentication.

---

## 3. Neon Database Security, Backup & Recovery Procedures

### Observed Configuration (`quietspace-db` / `purple-cherry-93596126`)
- **Plan & Limits:** Free (`$0/month`, no payment method attached) — `1 GB` storage per project, up to `2 CU / 8 GB RAM`, `100 CU-hours` per project, `100` projects max.
- **Region & Placement:** `iad1` (co-located with `quietspace-api` Vercel Functions).
- **Transport & Secret Controls:** `DATABASE_URL` and `DATABASE_URL_UNPOOLED` use SSL (`POSTGRES_URL_NO_SSL` is injected by the Neon integration but unused by `backend/app/core/config.py` / `backend/migrations/env.py`); Vercel Storage Settings provides **Rotate Secrets** (last rotated `12/7/2026`).

### Findings & Recovery Posture
- **[Medium] Neon Console Account Activation Pending / Exact PITR Retention Unverified Live:** Clicking **Open in Neon** from Vercel redirected to `https://console.neon.tech` displaying an email activation prompt (*"We sent you an email with a link to activate your Neon account"*). Until activated:
  - Live storage/CU-hour consumption telemetry inside Neon Console could not be inspected.
  - Exact Free-tier Point-in-Time Recovery (PITR) retention window and instant branch/restore UI could not be exercised directly.
- **[Medium] No Automated Logical Export (`pg_dump`) Schedule Configured:** Relying solely on Free-tier storage without tested recovery steps risks accidental loss if destructive DDL or data mistakes occur.
- **Recommended Backup & Recovery Procedure:**
  1. Complete the email activation link for `https://console.neon.tech` so you have direct access to branches, PITR restore/time-travel, and usage metrics.
  2. Before risky migrations, create a quick branch in Neon Console (`Create Branch` from `main` at current timestamp) or run a local `pg_dump --format=custom --no-owner --no-acl` against the unpooled direct connection string stored offline.
  3. After a secret rotation in Vercel Storage (`Rotate Secrets`), immediately redeploy `quietspace-api` so serverless instances pick up the rotated credentials.

---

## 4. In-Memory Rate Limiter Under Vercel Serverless Execution

- **Audited Code:** [`backend/app/core/rate_limit.py`](../backend/app/core/rate_limit.py) (`SlidingWindowRateLimiter`, `max_keys=10_000`) and [`backend/app/api/deps.py`](../backend/app/api/deps.py) (`_resolve_client_ip` checking `x-vercel-forwarded-for`, `x-forwarded-for`, `request.client.host`).
- **[High] Per-Instance Memory Scope Under Serverless Scaling & Cold Starts:**
  - *Evidence:* `_attempts` is an in-process Python `dict` guarded by `threading.Lock`. While `_resolve_client_ip` accurately reads Vercel's `x-vercel-forwarded-for` header and protects a single warm Fluid Compute instance (throttling after 5 attempts per 60 seconds), state resets on cold starts, redeployments, or horizontal scaling across concurrent microVMs.
  - *Why it matters:* A determined attacker triggering concurrent requests or cold invocations can exceed the intended 5-attempts/60s budget across `/api/v1/auth/login`, `/register`, `/change-password`, and `DELETE /api/v1/users/me`.
  - *Recommended fix (choose one when hardening further):*
    1. **Vercel Firewall Custom Rate Limiting Rules** (platform edge enforcement on `/api/v1/auth/*` and `DELETE /api/v1/users/me` with zero code/infra complexity — check Hobby plan availability/quotas in Vercel Firewall).
    2. **PostgreSQL-backed sliding window table** (zero new third-party services, survives serverless scaling using existing Neon DB).
    3. **Upstash Redis** (`@upstash/ratelimit` or REST API) via Vercel Marketplace.

---

## 5. Authentication, Session Cookies, CSRF, CORS & Account Deletion Security

### Verified Live HTTP Evidence (`https://quietspace-jet.vercel.app` & `https://quietspace-api.vercel.app`)
1. **CORS Preflight Enforcement — Not an issue:**
   - `OPTIONS https://quietspace-api.vercel.app/api/v1/auth/login` with `Origin: https://evil.example` -> **HTTP `400 Bad Request`**, **no** `Access-Control-Allow-Origin` header returned.
   - `OPTIONS https://quietspace-api.vercel.app/api/v1/auth/login` with `Origin: https://quietspace-jet.vercel.app` -> **HTTP `200 OK`**, `Access-Control-Allow-Origin: https://quietspace-jet.vercel.app`, `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Headers: Accept, Accept-Language, Content-Language, Content-Type, X-CSRF-Token`.
2. **Origin Validation (`verify_origin`) — Not an issue:**
   - `POST https://quietspace-jet.vercel.app/api/v1/auth/register` with spoofed `Origin: https://evil.example` -> **HTTP `403 Forbidden`**.
3. **Cookie Attributes & Cache Control — Not an issue:**
   - `POST https://quietspace-jet.vercel.app/api/v1/auth/register` -> **HTTP `201`**, `Cache-Control: no-store`, `Set-Cookie` emitted:
     - `quietspace_session=<REDACTED>; HttpOnly; Max-Age=604800; Path=/; SameSite=lax; Secure`
     - `quietspace_csrf=<REDACTED>; Max-Age=604800; Path=/; SameSite=lax; Secure`
4. **CSRF Protection (`verify_csrf_and_origin`) — Not an issue:**
   - Authenticated `POST /api/v1/tasks` omitting `X-CSRF-Token` -> **HTTP `403 Forbidden`**.
   - Authenticated `DELETE /api/v1/users/me` omitting `X-CSRF-Token` -> **HTTP `403 Forbidden`**.
5. **[Medium — FIXED & VERIFIED LIVE] `DELETE /api/v1/users/me` Omitted `Set-Cookie` Clearing Headers:**
   - *Evidence before fix:* In [`backend/app/api/v1/users.py`](../backend/app/api/v1/users.py), `delete_my_account` called `clear_auth_cookies(response)` on FastAPI's injected `Response`, then returned a newly instantiated `Response(status_code=204)`. Live `DELETE /api/v1/users/me` returned `204` with **no `Set-Cookie` headers**, leaving stale `quietspace_session` and `quietspace_csrf` cookies in the browser until reload.
   - *Fix applied (commit `14d5433`):* Updated `delete_my_account` to call `clear_auth_cookies(empty_response)` on the returned `204` `Response` object, and added header assertions in [`backend/tests/test_users_integration.py`](../backend/tests/test_users_integration.py). Verified with `.\.venv\Scripts\ruff.exe check .` (**PASS**) and `.\.venv\Scripts\pytest.exe -v` (**58 passed**).
   - *Live proof after `14d5433` deployed:* Disposable account `audit.fix.*@example.com` registered (`201`), deleted (`204`), emitted `quietspace_session=<REDACTED>; ... Max-Age=0; Path=/; SameSite=lax; Secure` and `quietspace_csrf=<REDACTED>; ... Max-Age=0; Path=/; SameSite=lax; Secure` + `Cache-Control: no-store`, and subsequent `GET /api/v1/auth/me` returned **`401`**.
6. **[Medium] Missing `Content-Security-Policy` (`CSP`) Header:**
   - *Evidence:* Neither `https://quietspace-jet.vercel.app/` nor `https://quietspace-api.vercel.app/` emits a `Content-Security-Policy` header.
   - *Note:* [`frontend/index.html`](../frontend/index.html) currently uses an inline `<script>` for pre-paint dark-mode initialization and Google Fonts stylesheets (`fonts.googleapis.com` / `fonts.gstatic.com`), so adding a strict CSP must carefully hash/externalize that inline theme script (or start with `Content-Security-Policy-Report-Only`) to avoid breaking dark-mode initialization.

---

## 6. Vercel Deployment & Runtime Logs

- **`quietspace` (Frontend Observability):** `212` CDN requests recorded with `0%` error rate; live CDN/Edge logs show zero 5xx errors.
- **`quietspace-api` (Runtime & Request Logs):** `"No Runtime Logs in the Last 30 Minutes"` (zero Python tracebacks, cold-start exceptions, or database timeout crashes). Request log history shows expected `200`/`201`/`204` API responses, expected `401` on logged-out `/api/v1/auth/me` probes, expected `404` on root preview probes, and **zero HTTP 500s**. Build logs confirmed Python `3.13` installation and `python -m alembic upgrade head` completion.

**Classification:** **Not an issue**.

---

## 7. Frontend & Backend Exposed Secret Audit

- **`git ls-files` Check:** `.env` is **not** tracked; only `.env.example` placeholder file is tracked.
- **Source & Build Bundle Scan:** Scanned `frontend/src/**/*.ts`, `frontend/src/**/*.tsx`, `frontend/vercel.json`, `backend/vercel.json`, and compiled `frontend/dist/**/*.{js,html}`:
  - Zero occurrences of `postgresql://`, `postgres://`, `neon.tech`, `DATABASE_URL`, `SECRET_KEY`, API tokens, or hardcoded credentials.
  - One benign match in `frontend/dist/assets/react-vendor-B32vmlkF.js`: React Router's built-in internal fallback `let c="http://localhost"` (not an API endpoint or configuration leak).
- **Dashboard Env Check:** Frontend project `quietspace` has zero environment variables; backend secrets are stored exclusively inside Vercel encrypted project/Neon Storage configuration.

**Classification:** **Not an issue**.

---

## 8. Mobile Responsiveness & Production UI

Tested live on `https://quietspace-jet.vercel.app` across `/`, `/login`, `/register`, `/status`, and `/nonexistent-page` at **`375×812` (Mobile)** and **`1440×900` (Desktop)** in Light & Dark modes:
- **Horizontal Overflow:** `0` overflow across all 5 tested routes (`375×812` and `1440×900`).
- **Light & Dark Theme Toggle:** Verified working on both mobile and desktop viewports with crisp contrast and readable frosted-glass surfaces.
- **Console Errors:** Zero JavaScript runtime errors or unexpected network failures (only expected `401` on logged-out `/api/v1/auth/me`).

**Classification:** **Not an issue**.

---

## 9. Missing Production Essentials

1. **[Medium] Privacy Policy & Terms of Service Missing:** [`frontend/src/pages/LandingPage.tsx`](../frontend/src/pages/LandingPage.tsx) footer only links to `#features`, `/login`, and `/register`, and no `/privacy` or `/terms` routes exist. Before onboarding real external users, publish clear Privacy Policy and Terms of Service pages linked from the footer and registration page.
2. **[Medium] No Error Tracking or External Uptime Alerting:** Vercel Web Analytics and Speed Insights are disabled on `quietspace`, no frontend/backend error tracker (e.g., Sentry) is configured, and no external uptime monitor pings `https://quietspace-api.vercel.app/api/v1/health` for downtime/database alerts.
3. **[Low] No Self-Service Password Reset Flow:** Authentication supports registration, login, session revocation, password change while signed in (`/account`), and account deletion, but has no forgot-password / email recovery flow if a user forgets their password (account deletion intentionally hard-deletes data).
4. **[Low] Custom Domain & Footer `/status` Link:** Running on default `*.vercel.app` subdomains (`quietspace-jet.vercel.app` / `quietspace-api.vercel.app`) rather than a branded custom domain, and `/status` is reachable directly but not linked from the landing page footer.

---

## 10. GitHub `main` Synchronization

- Verified local `HEAD` matches `origin/main` (`https://github.com/beenishkashifpk-cloud/quietspace.git`) before the audit fix (`f345241`) and pushed commit `14d5433` (`fix(auth): emit Set-Cookie deletion headers on account deletion`) cleanly to `main`.
- Confirmed `quietspace-api` automatically built and deployed `14d5433` live to `https://quietspace-api.vercel.app` and passed live post-deploy cookie-deletion verification.

**Classification:** **Not an issue**.

---

## Recommended Next Steps (Priority Order)

1. **[High Priority]** Add distributed edge or store-backed rate limiting for auth routes (`Vercel Firewall` rate-limit rule on `/api/v1/auth/*` and `/api/v1/users/me`, or PostgreSQL/Upstash counter) so brute-force limits cannot be reset across serverless instances.
2. **[Medium Priority]** Activate your Neon account via the email link from `https://console.neon.tech` to verify Free-tier PITR retention, monitor storage/CU-hour usage, and configure isolated database branches for Preview deployments.
3. **[Medium Priority]** Add `/privacy` and `/terms` pages linked in the landing footer and signup form.
4. **[Medium Priority]** Configure external uptime monitoring against `https://quietspace-api.vercel.app/api/v1/health` and enable error/performance telemetry (e.g., Vercel Web Analytics + Sentry).
5. **[Medium Priority]** Roll out `Content-Security-Policy` headers (starting with `Content-Security-Policy-Report-Only`, plus a SHA-256 hash or external file for the theme pre-paint script in `frontend/index.html`).
