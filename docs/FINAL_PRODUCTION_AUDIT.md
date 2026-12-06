# QuietSpace — Final Production Readiness Audit

**Audit Date:** 2026-12-06  
**Repository:** `C:\xampp\htdocs\CIT331\quietspace` (`main...origin/main` at `269508d`)  
**Stack:** React 19 + TypeScript + Vite 6 + Tailwind CSS + TanStack Query v5 + Recharts 3 | FastAPI + Pydantic v2 + SQLAlchemy 2 + Alembic + PostgreSQL 16  
**Verified Baseline:**  
- Backend: `alembic check` passed (`521db29afa35`), `ruff check .` passed, `pytest -v` passed (`54 passed, 2 warnings`).  
- Frontend: `npm.cmd run test` passed (`14 files, 63 tests`), `tsc --noEmit` passed, `vite build` passed (`dist/assets/index-CVl-cvKb.js` `1,083.50 kB` — Rollup `>500 kB` chunk warning).  
- Deployment Status: Configured locally with placeholders; **not yet deployed** to Vercel or Render.

---

## 1. Features That Are Genuinely Complete

- **Authentication & Server-Managed Sessions (`backend/app/api/v1/auth.py`, `backend/app/services/auth_service.py`, `backend/app/core/security.py`):** Argon2id password hashing, 256-bit `secrets.token_urlsafe(32)` session tokens stored as SHA-256 `token_hash`, `HttpOnly; SameSite=Lax` cookies, session rotation on login/password change, revocation on logout, dummy password timing-attack mitigation, strict `Origin`/`Referer` + constant-time `X-CSRF-Token` validation.
- **Task Management & Calendar (`backend/app/api/v1/tasks.py`, `frontend/src/pages/TasksPage.tsx`, `CalendarPage.tsx`):** Ownership-scoped CRUD, priority/status/overdue filtering, `ILIKE` wildcard escaping, server-managed `completed_at`, pagination, and Day/Week/Month calendar views in UTC↔local time.
- **Server-Authoritative Focus Timer (`backend/app/api/v1/focus.py`, `frontend/src/components/focus/FocusTimerCard.tsx`):** PostgreSQL composite FK `ON DELETE SET NULL (task_id)`, partial unique active/paused session index, row locking, idempotent completion, `planned_duration` capping on Complete/Stop, pause-time exclusion, `1–240m` custom validation, expired/paused refresh recovery, `visibilitychange` resync, and `completed`/`stopped`-only deletion guard (`409` otherwise).
- **Distraction Logging (`backend/app/api/v1/distractions.py`, `frontend/src/components/focus/DistractionLogger.tsx`):** 8 structured blocker categories, composite FK `ON DELETE CASCADE` on parent session, filtering, pagination, and deletion.
- **Activity-Backed Goals (`backend/app/api/v1/goals.py`, `frontend/src/pages/GoalsPage.tsx`):** Daily/weekly/monthly goals computed dynamically in user IANA timezone (`focus_minutes`, `tasks_completed`, `manual`), archive freezing, expiry indicators.
- **Focus Intelligence Analytics & Dashboard (`backend/app/api/v1/analytics.py`, `frontend/src/pages/DashboardPage.tsx`, `AnalyticsPage.tsx`):** 12 PostgreSQL-computed metrics with DST-safe local timezone boundaries, zero-baseline WoW handling, break/cancelled exclusions, and Recharts visualizations.
- **Profile, Timezone, Appearance & Account Deletion (`backend/app/api/v1/users.py`, `SettingsPage.tsx`, `AccountShellPage.tsx`):** Verified email updates, IANA timezone validation via `ZoneInfo`, visual Light/Dark/System theme switching (`ThemeContext.tsx`), and single-transaction child-to-parent account deletion (`delete_user_account`).
- **Public Experience & SEO Metadata (`LandingPage.tsx`, `StatusPage.tsx`, `NotFoundPage.tsx`, `robots.txt`, `sitemap.xml`):** Interactive hero studio & bento cards, live DB health check (`/api/v1/health`), custom 404, and route-level `noindex` protection on private routes.

---

## 2. Features That Are Partially Implemented

### F-01: `VITE_API_BASE_URL` Cross-Origin Override Documented Without Client Wiring
- **Severity:** High
- **File / Component:** `.env.example` (line 21), `frontend/src/services/apiClient.ts` (line 71), `frontend/src/services/healthService.ts` (line 16)
- **Evidence:** `.env.example:21` documents `# VITE_API_BASE_URL=https://your-backend.onrender.com`, but `apiRequest` calls `fetch(path, ...)` directly and `fetchHealth` calls `fetch("/api/v1/health", ...)` directly without reading `import.meta.env.VITE_API_BASE_URL`.
- **Why It Matters:** Same-origin `/api` proxy via `frontend/vercel.json` is the primary architecture, but anyone deploying with `VITE_API_BASE_URL` expects it to apply cleanly without double `/api` prefixes or ignored overrides.
- **Recommended Fix:** Export `resolveApiUrl(path)` in `apiClient.ts` to honor `import.meta.env.VITE_API_BASE_URL` when set (preventing trailing-slash or `/api` duplication) while returning `path` unchanged when unset.
- **Blocks Deployment:** Yes (for non-proxy configurations / documented contract parity).

### F-02: `sitemap.xml` Contains Uncustomized Placeholder Production Domain
- **Severity:** Low
- **File / Component:** `frontend/public/sitemap.xml` (lines 4, 9, 14, 19)
- **Evidence:** Uses `https://quietspace.app/` placeholder URLs.
- **Why It Matters:** Once deployed to Vercel, `sitemap.xml` should reference the actual assigned `.vercel.app` or custom domain for search indexing.
- **Recommended Fix:** Document updating `frontend/public/sitemap.xml` with the live Vercel domain in the post-deploy manual steps in `docs/DEPLOYMENT.md`.
- **Blocks Deployment:** No.

---

## 3. Bugs and Functional Problems

### F-03: TanStack Query Retries 4xx Client Errors and Leaves Non-Auth Cache on Logout
- **Severity:** High (Privacy & Functional UX)
- **File / Component:** `frontend/src/context/AuthContext.tsx` (lines 64–83), `frontend/src/main.tsx` (line 7)
- **Evidence:**
  - `AuthContext.tsx:78-83`: `logoutMutation.onSuccess` sets `AUTH_QUERY_KEY` to `null` but does not clear `["tasks", ...]`, `["focus", ...]`, `["goals", ...]`, or `["analytics", ...]` queries from TanStack Query memory; `loginMutation` / `registerMutation` likewise leave stale queries if switching accounts in the same tab.
  - `main.tsx:7`: `new QueryClient()` uses TanStack Query defaults (`retry: 3` even on `400/401/403/404`, and `refetchOnWindowFocus: true`).
- **Why It Matters:** On shared browsers or account switches, brief stale cache flashes can expose previous user records; retrying `401/403/404` delays error states and adds unnecessary backend traffic.
- **Recommended Fix:** Clear all non-auth queries (`queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" })`) on `logout`, `login`, and `register`; configure `QueryClient` defaults to skip retries on `ApiError` with status `< 500`, cap retries at 1, set `staleTime: 15_000`, and set `refetchOnWindowFocus: false`.
- **Blocks Deployment:** No (strongly recommended before production).

### F-04: Deprecated Starlette Status Constant Emitting Test Warning
- **Severity:** Low
- **File / Component:** `backend/app/api/v1/tasks.py` (lines 40, 83)
- **Evidence:** Uses `status.HTTP_422_UNPROCESSABLE_ENTITY`, producing `StarletteDeprecationWarning` during `pytest` runs (`tasks.py` vs `distractions.py:37` which already uses `HTTP_422_UNPROCESSABLE_CONTENT`).
- **Why It Matters:** Keeps backend logs/CI output clean and future-proof against Starlette major upgrades.
- **Recommended Fix:** Replace `HTTP_422_UNPROCESSABLE_ENTITY` with `HTTP_422_UNPROCESSABLE_CONTENT`.
- **Blocks Deployment:** No.

---

## 4. Security Weaknesses

### F-05: `/openapi.json` Exposed in Production and Missing `HSTS` / `Cache-Control: no-store` Headers
- **Severity:** High
- **File / Component:** `backend/app/main.py` (lines 14–19, 29–35)
- **Evidence:**
  - `main.py:17` sets `docs_url="/api/docs" if settings.APP_ENV != "production" else None`, but omits `openapi_url=None` when `APP_ENV == "production"`, leaving `/openapi.json` publicly downloadable.
  - `add_security_headers` sets `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`, but omits `Strict-Transport-Security` in production and `Cache-Control: no-store` on `/api/v1/auth` and `/api/v1/users` responses.
- **Why It Matters:** Disabling `/openapi.json` reduces automated endpoint enumeration in production; `Cache-Control: no-store` prevents intermediary or browser HTTP caching of CSRF tokens and user profile PII; `HSTS` enforces HTTPS transport.
- **Recommended Fix:** Set `openapi_url=None if settings.APP_ENV == "production" else "/openapi.json"`, add `Strict-Transport-Security` when `APP_ENV == "production"`, and set `Cache-Control: no-store` on `/auth` and `/users` responses.
- **Blocks Deployment:** No (High security hardening).

### F-06: In-Memory Rate Limiter Unbounded Key Growth, Reverse-Proxy Client IP Blindness, and Missing Delete-Account Throttling
- **Severity:** High
- **File / Component:** `backend/app/core/rate_limit.py` (lines 9–39), `backend/Dockerfile` (line 21), `backend/app/api/v1/users.py` (line 42)
- **Evidence:**
  - `rate_limit.py:13`: `defaultdict(deque)` grows indefinitely across distinct keys/IPs because empty/expired buckets are never evicted.
  - `Dockerfile:21`: Uvicorn starts without `--proxy-headers --forwarded-allow-ips='*'`. Behind Render's reverse proxy (or Vercel's rewrite proxy), `request.client.host` resolves to the proxy's internal IP rather than the caller's client IP, causing all users to share one rate-limit bucket!
  - `users.py:42`: `DELETE /api/v1/users/me` checks `current_password` via Argon2id without `rate_limit_auth`, unlike `login`, `register`, and `change-password`.
  - **Architectural Note:** For a single-container Render web service, an in-memory bounded rate limiter is acceptable without adding Redis infrastructure. If scaled horizontally across multiple Render instances, shared PostgreSQL or Redis rate limiting should be introduced.
- **Why It Matters:** Unbounded buckets create a memory-exhaustion vector; missing `--proxy-headers` breaks per-client throttling behind Render/Vercel; unthrottled account deletion exposes password guessing on an authenticated session.
- **Recommended Fix:** Bound `SlidingWindowRateLimiter` (`max_keys=10_000`) with expired-bucket sweeps; add `--proxy-headers --forwarded-allow-ips='*'` to `backend/Dockerfile`; attach `Depends(rate_limit_auth("delete_account"))` to `DELETE /api/v1/users/me`; document multi-instance trade-offs clearly in `docs/SECURITY.md`.
- **Blocks Deployment:** Yes (missing `--proxy-headers` degrades rate limiting behind Render's proxy).

---

## 5. Frontend UI/UX Improvements

### F-07: Sync `<meta name="theme-color">` with Updated Crystal Palette
- **Severity:** Low
- **File / Component:** `frontend/index.html` (lines 6, 46), `frontend/src/context/ThemeContext.tsx` (line 61)
- **Evidence:** Both still write `#F8F7F3` (Light) and `#0E1015` (Dark), whereas `frontend/src/index.css` updated `--bg-canvas` to `246 245 241` (`#F6F5F1`) and `11 13 19` (`#0B0D13`).
- **Why It Matters:** Ensures browser address bars on mobile Safari/Chrome match the exact canvas color without a 1-shade seam.
- **Recommended Fix:** Update hex constants in `index.html` and `ThemeContext.tsx` to `#F6F5F1` and `#0B0D13`.
- **Blocks Deployment:** No.

---

## 6. Responsive Design Problems

- Audited `AppLayout.tsx`, `LandingPage.tsx`, `AuthSplitLayout.tsx`, `DashboardPage.tsx`, `FocusPage.tsx`, `TasksPage.tsx`, `GoalsPage.tsx`, `AnalyticsPage.tsx`, `CalendarPage.tsx`, and `SettingsPage.tsx`.
- Prior QA resolved horizontal overflow on `375×812`, calendar stacking, and `<select>` double carets. Chunk 5 will run a fresh live multi-viewport verification across `1440×900`, `1280×800`, `768×1024`, and `375×812` in Light and Dark modes to confirm zero regressions after the frosted crystal upgrade.

---

## 7. Performance Concerns

### F-08: Monolithic 1,083 kB Production JS Bundle and Heavy Mobile Backdrop Blur
- **Severity:** Medium
- **File / Component:** `frontend/src/App.tsx` (lines 6–18), `frontend/vite.config.ts`, `frontend/src/index.css` (lines 89–149)
- **Evidence:**
  - `npm.cmd run build` outputs a single `1,083.50 kB` (`313.94 kB` gzip) JS bundle with a Rollup chunk-size warning because all 13 routes and `recharts` + `d3` dependencies are eagerly bundled into the `/` entrypoint.
  - `index.css` applies `backdrop-filter: blur(20px)` and `blur(24px)` across glass cards regardless of viewport, which increases mobile GPU overdraw during scrolling.
- **Why It Matters:** First-time visitors to `/` download charting libraries they do not use until login; dialing mobile blur down to `blur(12px)` under `768px` preserves visual depth while improving mobile frame pacing.
- **Recommended Fix:** Lazy-load authenticated workspace pages in `App.tsx` (`React.lazy` + `Suspense`), split `charts-vendor`, `react-vendor`, and `data-vendor` in `vite.config.ts` `manualChunks`, and add a `@media (max-width: 767px)` glass blur optimization in `index.css`.
- **Blocks Deployment:** No.

---

## 8. Accessibility Issues

- Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`, `<aside>`), skip links (`#main-content`, `#landing-main`), `aria-expanded`/`aria-controls`, modal Escape + focus restore (`Modal.tsx`), `:focus-visible` outline (`index.css`), and `prefers-reduced-motion` guards (`CursorGlow.tsx` & `index.css`) are in place. Re-verified dynamically in Chunk 5 live browser pass alongside `<Suspense>` `role="status"` loading fallback.

---

## 9. Deployment Blockers

### F-09: `DATABASE_URL` Scheme Mismatch & Manual `sync: false` in `render.yaml` (Critical Blocker)
- **Severity:** Critical
- **File / Component:** `backend/app/core/config.py` (line 20), `backend/requirements.txt` (line 5), `render.yaml` (lines 32–33)
- **Evidence:** Managed PostgreSQL services on Render provide `DATABASE_URL` with scheme `postgresql://` or `postgres://`. `backend/requirements.txt` installs `psycopg[binary]` (psycopg v3) **only** — `psycopg2` is not installed. Without an explicit `+psycopg` dialect driver, SQLAlchemy/Alembic attempts to load `psycopg2` and crashes on startup with `ModuleNotFoundError: No module named 'psycopg2'`. Furthermore, `render.yaml:32-33` sets `DATABASE_URL` to `sync: false` instead of linking `quietspace-db` via `fromDatabase`.
- **Why It Matters:** Both `alembic upgrade head` and `uvicorn app.main:app` in `backend/Dockerfile` will immediately fail on Render unless normalized.
- **Recommended Fix:** Add a `@field_validator("DATABASE_URL")` in `Settings` that automatically normalizes `postgres://` and `postgresql://` to `postgresql+psycopg://`, and link `quietspace-db` automatically via `fromDatabase` in `render.yaml`. Also trim trailing slashes in `Settings.cors_origins_list`.
- **Blocks Deployment:** **Yes (Critical).**

### F-10: Vercel SPA Fallback Rewrites `/images/*` to `/index.html` (Critical Blocker)
- **Severity:** Critical
- **File / Component:** `frontend/vercel.json` (line 9)
- **Evidence:** `"source": "/((?!api/|assets/|robots\\.txt|sitemap\\.xml).*)"` excludes `api/`, `assets/`, `robots.txt`, and `sitemap.xml`, but **forgets `images/`** (`frontend/public/images/quietspace-sanctuary.jpg` and `quietspace-rhythm.jpg` added after `vercel.json` was written).
- **Why It Matters:** On Vercel, requests for `/images/quietspace-sanctuary.jpg` and `/images/quietspace-rhythm.jpg` will match the SPA rewrite and serve `index.html` instead of JPEG binaries, breaking all landing and auth visuals in production.
- **Recommended Fix:** Update exclusion regex to `"/((?!api/|assets/|images/|robots\\.txt|sitemap\\.xml|favicon\\.ico).*)"` and add explicit static cache + security response headers in `frontend/vercel.json`.
- **Blocks Deployment:** **Yes (Critical).**

---

## 10. Missing Automation and CI/CD

### F-11: Missing GitHub Actions CI Workflow
- **Severity:** Medium
- **File / Component:** `.github/workflows/` (absent)
- **Evidence:** No `.github/workflows/*.yml` files exist in the repository (`frontend/package-lock.json` and `backend/requirements.txt` are present).
- **Why It Matters:** Automated PR/push checks prevent schema drift, lint regressions, TypeScript breaks, and build failures before Render/Vercel auto-deploy.
- **Recommended Fix:** Create `.github/workflows/ci.yml` with a `backend` job (`postgres:16` service, `ruff check .`, `alembic upgrade head`, `alembic check`, `pytest -v`) and a `frontend` job (`npm ci`, `npm run typecheck`, `npm run test`, `npm run build`) requiring zero external secrets.
- **Blocks Deployment:** No.

---

## 11. Database and Migration Risks

- **Schema & Migrations Verified:** All 5 Alembic revisions (`59c299cbdf1a` -> `4768e1a1f513` -> `98539b47c9f3` -> `c4f20caf5078` -> `521db29afa35`) match SQLAlchemy models cleanly (`alembic check` returns zero pending changes).
- **Indexes & Cascades Audited:** User-scoped composite indexes (`ix_tasks_user_id_status`, `ix_tasks_user_id_due_date`, `ix_focus_sessions_user_id_started_at`, partial unique active session index, `ix_distractions_user_id_logged_at`, `ix_goals_user_id_dates`), composite FKs (`ON DELETE SET NULL (task_id)`, `ON DELETE CASCADE`), and explicit `delete_user_account` child-to-parent transaction order are sound.
- **Startup Migration Behavior:** `backend/Dockerfile` runs `alembic upgrade head && uvicorn ...` as non-root `appuser`. Once `F-09` (`DATABASE_URL` driver normalization) is fixed, startup migrations will execute cleanly against Render PostgreSQL 16.

---

## 12. Final Recommendations Summary

1. **Resolve Deployment Blockers First (Chunk 1):** Normalize `DATABASE_URL` in `backend/app/core/config.py`, wire `fromDatabase` in `render.yaml`, fix `/images/` exclusion + security/cache headers in `frontend/vercel.json`, and wire `resolveApiUrl` in `apiClient.ts`/`healthService.ts`.
2. **Harden Backend Security & Proxy Operation (Chunk 2):** Disable `/openapi.json` in production, emit `HSTS` + `Cache-Control: no-store`, bound `SlidingWindowRateLimiter`, throttle `DELETE /api/v1/users/me`, enable `--proxy-headers` in `Dockerfile`, and clear the Starlette 422 deprecation warning.
3. **Eliminate Cache Leakage & Bundle Bloat (Chunk 3):** Clear private queries on auth transitions, tune `QueryClient` defaults, code-split heavy workspace routes and `charts-vendor` (`vite.config.ts`), optimize mobile glass blur (`index.css`), and sync `theme-color`.
4. **Add Zero-Secret CI/CD (Chunk 4):** Add `.github/workflows/ci.yml` for backend (with PostgreSQL 16 service) and frontend verification.
5. **Re-Verify E2E & Update Deployment Docs (Chunk 5):** Run multi-viewport Light/Dark E2E QA, full backend + frontend regression checks, and publish a clear manual Vercel + Render deployment checklist in `docs/DEPLOYMENT.md`.

---

## 13. Resolution Tracking (Post-Audit Fixes)

| ID | Summary | Status | Commit | Verification |
| :--- | :--- | :--- | :--- | :--- |
| `F-01` | Wire `VITE_API_BASE_URL` cleanly via `resolveApiUrl` | Resolved | `3786b23` | `App.test.tsx` (`5 passed`), `npm.cmd run build` |
| `F-02` | Replace placeholder domain in `frontend/public/sitemap.xml` | Manual Post-Deploy | — | Documented in `docs/DEPLOYMENT.md` §3 |
| `F-03` | Clear non-auth Query cache on auth changes + configure `QueryClient` | Resolved | `3d3a2ca` | `AuthFlow.test.tsx` (`8 passed`), E2E verified |
| `F-04` | Replace deprecated `HTTP_422_UNPROCESSABLE_ENTITY` in `tasks.py` | Resolved | `1ab6eef` | `pytest -v` (`58 passed`, 0 422 warnings) |
| `F-05` | Disable `/openapi.json` in prod; add `HSTS` & `Cache-Control: no-store` | Resolved | `1ab6eef` | `test_auth_security.py`, `ruff check .` |
| `F-06` | Bound `SlidingWindowRateLimiter`, `--proxy-headers`, throttle `DELETE /users/me` | Resolved | `1ab6eef` | `test_auth_security.py`, `test_users_integration.py` |
| `F-07` | Sync `<meta name="theme-color">` to `#F6F5F1` / `#0B0D13` | Resolved | `3d3a2ca` | `ThemeContext.test.tsx` (`4 passed`) |
| `F-08` | Code-split routes, charts & vendors (`<500 kB` chunks) + `<768px` blur tuning | Resolved | `3d3a2ca`, `e1eefe3` | `vite build` (84.29 kB entry, 0 warnings), `vitest` (`65 passed`) |
| `F-09` | Normalize `DATABASE_URL` to `+psycopg` & wire `render.yaml` `fromDatabase` | Resolved | `3786b23` | `test_health.py` (`4 passed`), `ruff check .` |
| `F-10` | Fix Vercel `/images/` SPA rewrite exclusion + add static cache/security headers | Resolved | `3786b23` | Inspected `frontend/vercel.json`; awaiting live deploy |
| `F-11` | Add zero-secret GitHub Actions workflow (`.github/workflows/ci.yml`) | Resolved | `15b25c1` | Audited workflow steps & `pg_isready -U postgres` |
| `QA-01` | Fix authenticated `375px` `PublicHeader` button overflow & link mobile `/account` | Resolved | `a600644` | Verified live in Browser QA Pass B (`wsRight=344 <= 360`) |

