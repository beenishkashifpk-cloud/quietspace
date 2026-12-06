# QuietSpace Production Deployment Guide

> **Current Status Summary**
> - **Implemented & Tested Locally:** Complete (58 backend tests, 65 frontend tests, Alembic parity clean, multi-viewport E2E QA verified).
> - **Deployment Configuration:** Complete (`render.yaml`, `backend/Dockerfile`, `frontend/vercel.json`, automatic `DATABASE_URL` driver normalization).
> - **Actually Deployed:** **No** — awaiting manual creation of the Render and Vercel projects using your own accounts and domains.
> - **Production Verified:** **Pending** until you execute the post-deployment checklist in Section 10 below.

---

## 1. Architecture & Same-Origin Cookie Proxy

QuietSpace uses server-managed **`HttpOnly; SameSite=Lax` session cookies** paired with `X-CSRF-Token` headers and strict `Origin`/`Referer` verification (`verify_origin`).

Deploying the frontend on **Vercel** and proxying `/api/:path*` to **Render** keeps browser requests same-origin under your Vercel domain, avoiding third-party cookie blocking in Safari, Firefox, and Chrome without weakening cookie security.

---

## 2. Database & Backend Deployment (Render Blueprint + PostgreSQL 16)

1. Sign in to **Render** (`https://dashboard.render.com`) and click **New + -> Blueprint**.
2. Connect the GitHub repository `https://github.com/beenishkashifpk-cloud/quietspace` (branch `main`).
3. Render reads [`render.yaml`](../render.yaml), which provisions:
   - **`quietspace-db`**: Managed PostgreSQL 16 database (`quietspace`).
   - **`quietspace-api`**: Docker web service built from `backend/` ([`backend/Dockerfile`](../backend/Dockerfile)) running as non-root `appuser` and health-checked via `GET /api/v1/health`.
4. **Automatic `DATABASE_URL` Wiring:** `render.yaml` links `DATABASE_URL` from `quietspace-db` (`fromDatabase -> property: connectionString`), and [`backend/app/core/config.py`](../backend/app/core/config.py) automatically normalizes `postgres://` and `postgresql://` connection strings to `postgresql+psycopg://` for SQLAlchemy + Psycopg 3.
5. **Startup Migrations & Proxy Headers:** Every container start runs:
   ```sh
   alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'
   ```
   All 5 schema revisions (`59c299cbdf1a` -> `4768e1a1f513` -> `98539b47c9f3` -> `c4f20caf5078` -> `521db29afa35`) apply idempotently on first boot.
6. Set **`CORS_ORIGINS`** during Blueprint creation (initially `https://your-temp-app.vercel.app`, then update it immediately in Step 4 once Vercel assigns your final production domain).
7. Copy your assigned Render service URL (for example, `https://quietspace-api-xxxx.onrender.com`).

---

## 3. Frontend Deployment (Vercel)

1. Replace the placeholder backend URL in [`frontend/vercel.json`](../frontend/vercel.json) line 6 with your exact Render URL:
   ```json
   "destination": "https://YOUR-ACTUAL-RENDER-SERVICE.onrender.com/api/:path*"
   ```
   Verify that [`frontend/vercel.json`](../frontend/vercel.json) preserves the SPA fallback exclusion for `api/`, `assets/`, `images/`, `robots.txt`, `sitemap.xml`, and `favicon.ico`, plus the security and static caching headers.
2. Optionally update [`frontend/public/sitemap.xml`](../frontend/public/sitemap.xml) URLs from `https://quietspace.app/` to your live Vercel domain, then commit & push to `main`.
3. In **Vercel** (`https://vercel.com`), click **Add New -> Project** and import `quietspace`:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:** Leave `VITE_API_BASE_URL` **unset** when using the Vercel `/api/:path*` same-origin proxy (only set `VITE_API_BASE_URL` if deploying the frontend without the rewrite proxy).
4. Deploy and note your live Vercel production URL (for example, `https://quietspace-web.vercel.app`).

---

## 4. Production CORS Synchronization

1. Open **Render Dashboard -> `quietspace-api` -> Environment**.
2. Set **`CORS_ORIGINS`** to your exact Vercel HTTPS origin(s), comma-separated, with **no trailing slash** and **never `*`**:
   ```env
   CORS_ORIGINS=https://your-vercel-domain.vercel.app
   ```
   *(If you attach a custom domain later, set `CORS_ORIGINS=https://your-vercel-domain.vercel.app,https://yourcustomdomain.com`.)*
3. Save and let Render restart `quietspace-api`.

---

## 5. Complete Environment Variable Reference

Never commit real `.env` files or secrets to Git.

| Variable | Target | Required | Production Value / Notes |
| :--- | :--- | :--- | :--- |
| `APP_ENV` | Render (`quietspace-api`) | Yes | `production` (disables `/api/docs` & `/openapi.json`, enables `Strict-Transport-Security`, enforces `Secure` cookies) |
| `APP_NAME` | Render (`quietspace-api`) | No | `QuietSpace API` |
| `API_V1_PREFIX` | Render (`quietspace-api`) | No | `/api/v1` |
| `DATABASE_URL` | Render (`quietspace-api`) | Yes | Auto-linked via `render.yaml` (`fromDatabase`); `postgres://` / `postgresql://` auto-normalized to `postgresql+psycopg://` |
| `CORS_ORIGINS` | Render (`quietspace-api`) | Yes | Exact Vercel origin(s), e.g. `https://quietspace.vercel.app` (`*` rejected on startup) |
| `COOKIE_SECURE` | Render (`quietspace-api`) | Yes | `true` (HTTPS required for `HttpOnly` session + CSRF cookies) |
| `SESSION_TTL_HOURS` | Render (`quietspace-api`) | No | `168` (7 days) |
| `AUTH_RATE_LIMIT_MAX_ATTEMPTS` | Render (`quietspace-api`) | No | `5` attempts per window |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Render (`quietspace-api`) | No | `60` seconds |
| `VITE_API_BASE_URL` | Vercel (`frontend`) | No | Leave **unset** when using `frontend/vercel.json` `/api/:path*` proxy |

---

## 6. Backend Health & Migration Verification

After Render deploys `quietspace-api`:
1. Inspect Render service logs to confirm `alembic upgrade head` succeeded (`Running upgrade ... -> 521db29afa35`) and Uvicorn started with `--proxy-headers`.
2. Probe the backend health endpoint directly:
   ```bash
   curl -i https://YOUR-ACTUAL-RENDER-SERVICE.onrender.com/api/v1/health
   ```
   Expected: `HTTP/2 200`, `{"status":"ok","database":"connected"}`, `strict-transport-security`, `x-content-type-options: nosniff`, `x-frame-options: DENY`.
3. Confirm OpenAPI docs are disabled in production:
   ```bash
   curl -i https://YOUR-ACTUAL-RENDER-SERVICE.onrender.com/openapi.json
   curl -i https://YOUR-ACTUAL-RENDER-SERVICE.onrender.com/api/docs
   ```
   Expected: `404 Not Found` for both.

---

## 7. Frontend Proxy, Static Assets & SPA Fallback Verification

After Vercel deploys `frontend`:
1. Visit `https://your-vercel-domain/` and verify both `/images/quietspace-sanctuary.jpg` and `/images/quietspace-rhythm.jpg` return `HTTP 200` (`image/jpeg`), not `index.html`.
2. Visit `https://your-vercel-domain/robots.txt` and `https://your-vercel-domain/sitemap.xml` (`HTTP 200`).
3. Visit `https://your-vercel-domain/status` and verify the proxy reaches Render: displays **`API Status: ok · Database: connected`**.
4. Hard-refresh a protected route (`https://your-vercel-domain/tasks` or `/focus`): should load the React SPA cleanly without a Vercel `404`.

---

## 8. Cookie, CSRF & Security Header Verification

In Chrome DevTools (`Network` + `Application -> Cookies`) on `https://your-vercel-domain`:
1. Register or sign in on `/register` or `/login`.
2. Confirm `POST /api/v1/auth/register` (or `/login`) sets cookies under your Vercel domain:
   - `quietspace_session`: `HttpOnly = true`, `Secure = true`, `SameSite = Lax`
   - `quietspace_csrf`: `HttpOnly = false`, `Secure = true`, `SameSite = Lax`
   - Response headers include `Cache-Control: no-store`.
3. Confirm mutations (`POST /api/v1/tasks`) send `X-CSRF-Token` automatically and return `201 Created` (`403 Forbidden` if `X-CSRF-Token` or `Origin` is stripped).

---

## 9. Post-Deployment End-to-End Test Plan

Execute this manual smoke check on the live Vercel URL (`https://your-vercel-domain`):
1. **Auth & Navigation:** Register a test account -> refresh `/app` -> verify authenticated persistence -> test Light/Dark toggle & mobile responsive drawer.
2. **Tasks & Calendar:** Create task -> edit -> mark completed -> search/filter -> verify `/calendar`.
3. **Focus Timer & Recovery:** Start `25m` Pomodoro linked to task -> pause -> reload browser -> confirm live time recovery -> resume -> log distraction -> complete -> verify in History.
4. **Goals & Analytics:** Create goal -> inspect `/analytics` charts & metrics reflect real database totals -> update IANA timezone in `/settings`.
5. **Clean Up:** In `/settings` Danger Zone, delete the temporary test account (`DELETE` confirmation) -> verify redirect to `/login` and cookie expiration.
