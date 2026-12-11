# QuietSpace Production Deployment Guide

> **Current Status Summary**
> - **Implemented & Tested Locally:** Complete (`58` backend tests, `65` frontend tests, Alembic parity clean, multi-viewport E2E QA verified).
> - **Deployment Configuration:** Complete (`backend/vercel.json`, `backend/pyproject.toml`, `frontend/vercel.json`; `render.yaml` and `backend/Dockerfile` also preserved for container portability).
> - **Actually Deployed:** **Yes (100% Card-Free Production Stack)**
>   - **Live Frontend URL (Vercel):** `https://quietspace-jet.vercel.app`
>   - **Live Backend API URL (Vercel Python / FastAPI):** `https://quietspace-api.vercel.app`
>   - **Managed PostgreSQL:** **Neon Postgres** (`quietspace-db` via Vercel Storage Free tier, connected, schema revision `5469832979fc`)
> - **Production Verified:** **PASS** — full live E2E QA completed on `https://quietspace-jet.vercel.app` (public routes, `/status`, `/robots.txt`, `/sitemap.xml`, SPA reload routing, auth cookies + CSRF, tasks CRUD, focus timer + reload recovery + distractions, goals, analytics, calendar, settings, and account deletion).

---

## 1. Architecture & Same-Origin Cookie Proxy

QuietSpace uses server-managed **`HttpOnly; SameSite=Lax` session cookies** paired with `X-CSRF-Token` headers and strict `Origin`/`Referer` verification (`verify_origin`).

Deploying the frontend (`quietspace`) on **Vercel** and proxying `/api/:path*` to the FastAPI backend (`quietspace-api`) via [`frontend/vercel.json`](../frontend/vercel.json) keeps browser requests same-origin under `https://quietspace-jet.vercel.app`, avoiding third-party cookie blocking in Safari, Firefox, and Chrome without weakening cookie security.

> **Why Vercel + Neon instead of Render:** Render required a credit card verification step even for Free-tier Postgres provisioning. Deploying both the Vite React frontend and FastAPI backend as separate Vercel Hobby projects connected to Neon Postgres via Vercel Storage achieves a 100% free, card-free production environment.

---

## 2. Active Production Stack (Vercel + Neon Postgres)

### A. Managed PostgreSQL (`quietspace-db`)
- Provisioned **Neon Postgres** (`Free`, `$0/month`) in Vercel Storage and connected to `quietspace-api` (`Production` and `Preview`).
- Vercel injects **`DATABASE_URL`** (pooled, runtime queries) and **`DATABASE_URL_UNPOOLED`** (direct connection, DDL migrations).
- [`backend/app/core/config.py`](../backend/app/core/config.py) normalizes `postgres://` and `postgresql://` URLs to `postgresql+psycopg://`.
- [`backend/app/db/session.py`](../backend/app/db/session.py) uses `connect_timeout=10`, `pool_pre_ping=True`, `pool_recycle=300`, `pool_size=3`, `max_overflow=2` for serverless PostgreSQL wakeup resilience.

### B. Backend API (`quietspace-api`)
- **Live URL:** `https://quietspace-api.vercel.app`
- **Root Directory:** `backend`
- **Framework Preset:** `FastAPI` (Python `3.13` via [`backend/pyproject.toml`](../backend/pyproject.toml))
- **Bundle exclusions:** [`backend/vercel.json`](../backend/vercel.json) excludes `tests/**`, `.venv/**`, `.pytest_cache/**`, and `.ruff_cache/**`.
- **Automatic Migrations & Preview Guard:** `[tool.vercel.scripts]` executes [`backend/scripts/vercel_migrate.py`](../backend/scripts/vercel_migrate.py), running `python -m alembic upgrade head` on Production builds via [`backend/migrations/env.py`](../backend/migrations/env.py) (`DATABASE_URL_UNPOOLED` -> `POSTGRES_URL_NON_POOLING` -> `DATABASE_URL`) across revisions (`59c299cbdf1a` -> ... -> `5469832979fc`). Preview builds skip migrations by default unless `ALLOW_PREVIEW_MIGRATIONS=true` is set alongside an isolated Neon Preview branch.
- **Deployment Protection:** Standard Protection (Production alias `https://quietspace-api.vercel.app` stays publicly reachable; preview URLs stay protected).

### C. Frontend SPA (`quietspace`)
- **Live URL:** `https://quietspace-jet.vercel.app`
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite` (`npm run build` -> `dist`)
- **API Proxy:** [`frontend/vercel.json`](../frontend/vercel.json) rewrites `/api/:path*` to `https://quietspace-api.vercel.app/api/:path*` and keeps `/assets/`, `/images/`, `/robots.txt`, `/sitemap.xml`, and `/favicon.ico` outside the SPA `/index.html` fallback.
- **`VITE_API_BASE_URL`:** Intentionally **unset** so all client calls target same-origin `/api/v1/*`.
- **Sitemap:** [`frontend/public/sitemap.xml`](../frontend/public/sitemap.xml) points to `https://quietspace-jet.vercel.app/`.

---

## 3. Production Environment Variable Reference

Never commit real `.env` files, database URLs, or secrets to Git.

| Variable | Project | Required | Production Value / Notes |
| :--- | :--- | :--- | :--- |
| `APP_ENV` | `quietspace-api` | Yes | `production` (disables `/api/docs` & `/openapi.json`, enables `Strict-Transport-Security`, enforces `Secure` cookies) |
| `APP_NAME` | `quietspace-api` | No | `QuietSpace API` |
| `API_V1_PREFIX` | `quietspace-api` | No | `/api/v1` |
| `DATABASE_URL` | `quietspace-api` | Yes | Auto-injected by Neon Vercel Storage (`postgresql://...` normalized to `postgresql+psycopg://`) |
| `DATABASE_URL_UNPOOLED` | `quietspace-api` | Recommended | Auto-injected by Neon Vercel Storage; preferred by [`backend/migrations/env.py`](../backend/migrations/env.py) for `alembic upgrade head` |
| `CORS_ORIGINS` | `quietspace-api` | Yes | `https://quietspace-jet.vercel.app` (exact HTTPS origin, no trailing slash, `*` rejected on startup) |
| `COOKIE_SECURE` | `quietspace-api` | Yes | `true` (HTTPS required for `HttpOnly` session + CSRF cookies) |
| `SESSION_TTL_HOURS` | `quietspace-api` | No | `168` (7 days) |
| `RATE_LIMIT_SECRET` | `quietspace-api` | Yes | Server-side secret (`>= 32` random chars) for HMAC-SHA256 rate-limit bucket keys; required in `production` (fails closed `503` if missing/short) |
| `AUTH_RATE_LIMIT_MAX_ATTEMPTS` | `quietspace-api` | No | `5` per-IP attempts per window |
| `AUTH_RATE_LIMIT_ACCOUNT_MAX_ATTEMPTS` | `quietspace-api` | No | `10` normalized-email login attempts per window |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | `quietspace-api` | No | `60` seconds |
| `AUTH_RATE_LIMIT_CLEANUP_INTERVAL_SECONDS` | `quietspace-api` | No | `300` seconds between bounded expired-row cleanup sweeps |
| `AUTH_RATE_LIMIT_CLEANUP_BATCH_SIZE` | `quietspace-api` | No | `500` expired rows deleted per cleanup batch |
| `VITE_API_BASE_URL` | `quietspace` | No | Leave **unset** when using [`frontend/vercel.json`](../frontend/vercel.json) `/api/:path*` proxy |

---

## 4. Operational Notes for Serverless Deployment

- **Neon Cold Wakeups & Function Cold Starts:** After idle periods on the Free tiers, Neon Postgres compute auto-suspends (~1–2s wakeup) and Vercel Python functions cold-start (~1s). `connect_timeout=10` and `pool_pre_ping=True` recover cleanly.
- **PostgreSQL Atomic Auth Rate Limiter:** As documented in [SECURITY.md](./SECURITY.md), `PostgresRateLimiter` tracks per-IP (plus normalized login email) counters atomically in Neon `auth_rate_limits` using `HMAC-SHA256` keys (`RATE_LIMIT_SECRET`), failing closed with `503` if the DB or secret is missing in production. For volumetric DDoS floods, complement with Vercel Firewall edge rules.

### Neon Backup, Recovery & Preview Isolation Runbook
1. **Neon Console Activation (`https://console.neon.tech`):** Complete the email activation link sent to your Neon account email so you can view storage/CU-hour telemetry, Free-tier PITR history retention, and branch restore controls directly.
2. **Preview Database Isolation:** [`backend/scripts/vercel_migrate.py`](../backend/scripts/vercel_migrate.py) prevents Vercel Preview deployments from altering Production tables (`VERCEL_ENV=preview` skips `alembic upgrade head` unless `ALLOW_PREVIEW_MIGRATIONS=true` is configured against an isolated Neon Preview branch).
3. **Offline Logical Backup (`pg_dump` — run locally using your private unpooled URL, never commit backups or credentials):**
   ```sh
   pg_dump "$DATABASE_URL_UNPOOLED" --format=custom --no-owner --no-acl --file=quietspace_backup.dump
   ```
4. **Restore / Instant Branch Recovery:** Use Neon Console **Restore / Time Travel (PITR)** to branch back to a timestamp before an incident, or restore a logical dump to a clean database/branch with `pg_restore --no-owner --no-acl --dbname="$TARGET_DATABASE_URL" quietspace_backup.dump`.
5. **Credential Rotation:** After running **Rotate Secrets** in Vercel Storage (`quietspace-db`), immediately trigger a Production **Redeploy** on `quietspace-api` so serverless instances reload updated database credentials.

---

## 5. Verified Production Checks

1. **Backend Health & Docs Lockdown (`https://quietspace-api.vercel.app`):**
   - `GET /api/v1/health` -> `200 OK`, `{"status":"ok","database":"connected"}`
   - `GET /openapi.json` -> `404 Not Found`
   - Vercel Build Logs confirmed initial 5 migrations (`521db29afa35`) and Phase 1 migration (`5469832979fc` — `auth_rate_limits`) applied cleanly; live auth checks confirmed `RATE_LIMIT_SECRET` is active (`401`/`200` normally, transitioning cleanly to `429` with `Retry-After: 51`/`50` after exceeding 5 attempts in 60s).
2. **Frontend Proxy, Assets & SPA Routing (`https://quietspace-jet.vercel.app`):**
   - `GET /` -> `200 OK`, `/images/quietspace-sanctuary.jpg` and `/images/quietspace-rhythm.jpg` loaded (`200 OK`, non-zero bounding boxes).
   - `GET /robots.txt` and `GET /sitemap.xml` -> `200 OK` serving `https://quietspace-jet.vercel.app` URLs.
   - `GET /status` -> `200 OK`, rendered `API Status: ok · Database: connected` via `GET /api/v1/health`.
   - Hard-refresh `/tasks` logged out -> `200 OK` cleanly redirected to `/login` (no Vercel `404`).
3. **Full Authenticated E2E Smoke Verification:**
   - Verified with a disposable account (`qa.live.1796817539306@example.com`, subsequently deleted via `DELETE /api/v1/users/me`):
     - **Register / Logout / Login:** `POST /register` (`201`), cookie + CSRF session established under `https://quietspace-jet.vercel.app`, logout -> `/login`, login (`200`) -> `/app`.
     - **Tasks CRUD:** Create (`201`), edit title/status, delete (`204`), persisted across reload.
     - **Focus Timer:** Start (`201`), pause (`200`), resume (`200`), browser reload recovery from PostgreSQL (`GET /api/v1/focus/active` -> `200`), log distraction (`201`), complete (`200`) -> History updated.
     - **Goals / Analytics / Calendar / Settings:** Created and updated daily goal (`3 / 5 units`, persisted across reload), rendered live `/analytics` metrics & `/calendar`, persisted updated Full Name on `/settings`.
     - **Account Deletion Cleanup:** `DELETE /api/v1/users/me` (`204`) redirected cleanly to `/login`, removing all disposable test rows. Zero console errors and zero unexpected 4xx/5xx API responses occurred.

---

## 6. Alternative Deployment Option: Render Blueprint (`render.yaml`)

If you attach a payment verification card to Render in the future and prefer an always-warm Docker container + PostgreSQL instance, [`render.yaml`](../render.yaml) and [`backend/Dockerfile`](../backend/Dockerfile) remain intact:
1. Create Blueprint from `https://github.com/beenishkashifpk-cloud/quietspace` (`main`) in Render (`quietspace-db` PostgreSQL 16 + `quietspace-api` Docker web service running `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'`).
2. Set `CORS_ORIGINS` on Render to your Vercel origin and point `frontend/vercel.json` `/api/:path*` to `https://<your-render-service>.onrender.com/api/:path*`.
