# QuietSpace — Final Production Readiness Roadmap

Sequential, small-chunk execution plan resolving all verified findings from [FINAL_PRODUCTION_AUDIT.md](./FINAL_PRODUCTION_AUDIT.md) without altering the application architecture or performing unauthorized live cloud deployments.

---

## Chunk Status Overview

| Chunk | Title | Status | Target Commit Scope |
| :--- | :--- | :--- | :--- |
| Chunk 0 | Author Phase 1 Audit Report & Phase 2 Chunk Roadmap | Completed | `docs/FINAL_PRODUCTION_AUDIT.md`, `docs/FINAL_PRODUCTION_ROADMAP.md` |
| Chunk 1 | Production Deployment Configs (Vercel, Render, DB URL & API Client) | Completed | `config.py`, `render.yaml`, `vercel.json`, `apiClient.ts`, `healthService.ts`, tests |
| Chunk 2 | Backend Security, Rate-Limiter Hardening & Proxy Readiness | Completed | `main.py`, `rate_limit.py`, `users.py`, `Dockerfile`, `tasks.py`, tests, `SECURITY.md` |
| Chunk 3 | Frontend Security, Code-Splitting & Glass Mobile Polish | Completed | `AuthContext.tsx`, `main.tsx`, `App.tsx`, `vite.config.ts`, `index.css`, `index.html`, `ThemeContext.tsx`, tests |
| Chunk 4 | Automated CI/CD Workflow (GitHub Actions) | Completed | `.github/workflows/ci.yml` |
| Chunk 5 | Multi-Viewport E2E QA, Full Regression Suite & Final Docs | Completed | Browser QA + `PublicHeader`, `AppLayout`, `DashboardPage`, all `docs/*.md`, `README.md` |

---

## Detailed Chunk Specifications

### Chunk 0 — Author Phase 1 Audit Report & Phase 2 Chunk Roadmap
- **Status:** Completed
- **Objective:** Inspect the full codebase, configurations, migrations, tests, and UI redesign; produce evidence-backed audit findings (`FINAL_PRODUCTION_AUDIT.md`) and sequenced chunks (`FINAL_PRODUCTION_ROADMAP.md`).
- **Exact Files Involved:** `docs/FINAL_PRODUCTION_AUDIT.md`, `docs/FINAL_PRODUCTION_ROADMAP.md`
- **Dependencies:** Full read-only repository inspection & baseline verification.
- **Implementation Tasks:**
  - Verify Git state, deployment files, backend security/models/migrations, frontend routes/context/bundle, and `.gitignore`.
  - Document every genuine issue with severity, file/line evidence, impact, and deployment-blocker classification.
- **Tests Required:** Baseline `alembic check`, `ruff check .`, `pytest -v`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
- **Acceptance Criteria:** Audit covers all 12 required areas accurately; roadmap breaks all fixes into verifiable sequential chunks.

---

### Chunk 1 — Production Deployment Configs (Vercel, Render, DB URL & API Client)
- **Status:** Completed
- **Objective:** Eliminate both Critical deployment blockers (`DATABASE_URL` driver mismatch and Vercel `/images/` rewrite collision) and wire `VITE_API_BASE_URL` cleanly.
- **Exact Files Involved:**
  - `backend/app/core/config.py`
  - `render.yaml`
  - `frontend/vercel.json`
  - `frontend/src/services/apiClient.ts`
  - `frontend/src/services/healthService.ts`
  - `backend/tests/test_health.py`
  - `frontend/tests/App.test.tsx`
- **Dependencies:** Chunk 0.
- **Implementation Tasks:**
  1. Normalize `postgres://` and `postgresql://` -> `postgresql+psycopg://` in `Settings` and strip trailing slashes in `cors_origins_list`.
  2. Link `quietspace-db` in `render.yaml` via `fromDatabase`.
  3. Exclude `images/` and `favicon.ico` from Vercel SPA fallback in `frontend/vercel.json` and add security + static asset `Cache-Control` headers.
  4. Export and apply `resolveApiUrl` in `apiClient.ts` and `healthService.ts`.
- **Tests Required:**
  - `.\.venv\Scripts\pytest.exe tests/test_health.py -v`
  - `.\.venv\Scripts\ruff.exe check .`
  - `npx.cmd vitest run tests/App.test.tsx`
  - `npm.cmd run typecheck && npm.cmd run build`
- **Acceptance Criteria:** `Settings` handles Render-style Postgres URLs transparently; `vercel.json` serves `/images/*` directly without SPA fallback; `resolveApiUrl` prevents duplicate `/api` segments; all tests pass.

---

### Chunk 2 — Backend Security, Rate-Limiter Hardening & Proxy Readiness
- **Status:** Completed
- **Objective:** Close production OpenAPI, HSTS, Cache-Control, rate-limiter memory/proxy-IP, and delete-account throttling findings without adding external infrastructure.
- **Exact Files Involved:**
  - `backend/app/main.py`
  - `backend/app/core/rate_limit.py`
  - `backend/app/api/v1/users.py`
  - `backend/app/api/v1/tasks.py`
  - `backend/Dockerfile`
  - `backend/tests/test_auth_security.py`
  - `backend/tests/test_users_integration.py`
  - `docs/SECURITY.md`
- **Dependencies:** Chunk 1.
- **Implementation Tasks:**
  1. Disable `openapi_url` when `APP_ENV == "production"`, add `Strict-Transport-Security` in production, and emit `Cache-Control: no-store` on `/auth` and `/users` routes.
  2. Bound `SlidingWindowRateLimiter` (`max_keys=10_000`) with expired-bucket eviction.
  3. Add `rate_limit_auth("delete_account")` dependency on `DELETE /api/v1/users/me`.
  4. Add `--proxy-headers --forwarded-allow-ips='*'` to `backend/Dockerfile` Uvicorn `CMD`.
  5. Replace deprecated `HTTP_422_UNPROCESSABLE_ENTITY` in `tasks.py`.
  6. Update `docs/SECURITY.md` with full 16-point production security review.
- **Tests Required:**
  - `.\.venv\Scripts\alembic.exe check`
  - `.\.venv\Scripts\ruff.exe check .`
  - `.\.venv\Scripts\pytest.exe -v`
- **Acceptance Criteria:** Zero Ruff errors, zero 422 deprecation warnings, all 54+ backend tests pass including new security/rate-limit assertions.

---

### Chunk 3 — Frontend Security, Performance Code-Splitting & Glass Mobile Polish
- **Status:** Completed
- **Objective:** Prevent cross-account query cache exposure, resolve the `>500 kB` bundle warning via lazy routes and vendor splitting, tune `QueryClient`, optimize mobile backdrop blur, and sync `theme-color`.
- **Exact Files Involved:**
  - `frontend/src/context/AuthContext.tsx`
  - `frontend/src/main.tsx`
  - `frontend/src/App.tsx`
  - `frontend/vite.config.ts`
  - `frontend/src/index.css`
  - `frontend/index.html`
  - `frontend/src/context/ThemeContext.tsx`
  - `frontend/tests/AuthFlow.test.tsx`
- **Dependencies:** Chunk 2.
- **Implementation Tasks:**
  1. Clear non-auth TanStack Query caches on `logout`, `login`, and `register`.
  2. Configure sensible `QueryClient` retry & staleTime defaults in `main.tsx`.
  3. Lazy-load heavy authenticated workspace pages in `App.tsx` with accessible `Suspense` fallback, and configure `manualChunks` in `vite.config.ts`.
  4. Reduce glass backdrop blur on `<768px` mobile viewports (`index.css`) and update `theme-color` (`#F6F5F1` / `#0B0D13`).
- **Tests Required:**
  - `npm.cmd run test` (all 14 suites)
  - `npm.cmd run typecheck`
  - `npm.cmd run build` (verify zero `>500 kB` chunk warning)
- **Acceptance Criteria:** Cache purge verified in unit tests; production build produces split chunks all `< 500 kB`; zero Vitest or TypeScript regressions.

---

### Chunk 4 — Automated CI/CD Workflow (GitHub Actions)
- **Status:** Completed
- **Objective:** Provide automated lint, migration check, backend PostgreSQL integration tests, and frontend typecheck/test/build checks on pushes and PRs without requiring unavailable secrets.
- **Exact Files Involved:**
  - `.github/workflows/ci.yml`
- **Dependencies:** Chunks 1–3.
- **Implementation Tasks:**
  1. Configure `backend` job with `postgres:16` service container (`pg_isready` health check), Python 3.13, `ruff check .`, `alembic upgrade head`, `alembic check`, and `pytest -v`.
  2. Configure `frontend` job with Node 22 (`npm ci`), `npm run typecheck`, `npm run test`, and `npm run build`.
- **Tests Required:** Syntax/structure validation of `.github/workflows/ci.yml`.
- **Acceptance Criteria:** Workflow reflects exact repository dependencies, directories, and verified local commands cleanly.

---

### Chunk 5 — Multi-Viewport Live E2E Browser QA, Final Verification & Documentation
- **Status:** Completed
- **Objective:** Execute comprehensive live browser QA (`1440×900`, `1280×800`, `768×1024`, `375×812` across Light/Dark/System themes + complete user E2E lifecycle), run final backend + frontend test suites, synchronize all documentation, and push cleanly to `origin/main`.
- **Exact Files Involved:**
  - `README.md`
  - `docs/DEPLOYMENT.md`
  - `docs/TESTING.md`
  - `docs/PROGRESS.md`
  - `docs/FINAL_PRODUCTION_AUDIT.md`
  - `docs/FINAL_PRODUCTION_ROADMAP.md`
- **Dependencies:** Chunks 1–4.
- **Implementation Tasks:**
  1. Verify local servers (`127.0.0.1:8000` and `localhost:5173`) and execute full responsive/theme & E2E functional walkthroughs.
  2. Re-run `pytest -v`, `ruff check .`, `alembic check`, `npm.cmd run test`, `npm.cmd run typecheck`, `npm.cmd run build`.
  3. Update all docs accurately distinguishing *Implemented*, *Tested locally*, *Deployment configured*, *Actually deployed*, and *Production verified*.
  4. Commit & push safely to `origin/main` and deliver the 20-section Final Report.
- **Acceptance Criteria:** Zero blocking issues remain; all automated tests pass; manual Vercel/Render/PostgreSQL steps clearly documented.
