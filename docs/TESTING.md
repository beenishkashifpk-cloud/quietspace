# QuietSpace Testing Guide

## 1. Backend Tests (`backend/`)

### Full Backend Suite (Unit, Security & PostgreSQL 16 Integration)
Requires running PostgreSQL 16 and `.env` (repo root or `backend/.env`) with `DATABASE_URL`:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```
**Verified Count:** **58 tests passed** (`test_health.py` [4], `test_db_integration.py` [1], `test_auth_security.py` [6], `test_auth_integration.py` [6], `test_tasks_unit.py` [5], `test_tasks_integration.py` [4], `test_focus_unit.py` [4], `test_focus_integration.py` [7], `test_distractions_unit.py` [3], `test_distractions_integration.py` [3], `test_goals_unit.py` [3], `test_goals_integration.py` [3], `test_analytics_unit.py` [3], `test_analytics_integration.py` [3], `test_users_integration.py` [3]).

### Unit & Schema Security Tests Only (No Database Required)
```powershell
cd backend
.\.venv\Scripts\pytest.exe -m "not integration" -v
```

### PostgreSQL Integration Tests Only
Covers real DB health (`SELECT 1`), Slice 1 auth/security (`register`, `login`/session rotation, `logout`/expiry revocation, strict `Origin`/`Referer` + CSRF, password change, rate limiting), Slice 2 task CRUD/completion/filtering/IDOR isolation, Slice 3 focus lifecycle/recovery/capping/locking/`DELETE` restrictions, Slice 4 distraction cascade & composite FK enforcement, Slice 5 timezone-aware goals, Slice 6 analytics + DST midnight boundaries, and Slice 7 profile updates + rate-limited atomic hard account deletion:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -m integration -v
```

### Backend Linter & Migrations (`ruff`, `alembic`)
```powershell
cd backend
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\alembic.exe check
```

---

## 2. Frontend Tests, Type Checks & Build (`frontend/`)

### Vitest + React Testing Library
Covers theme persistence & OS media sync (`ThemeContext.test.tsx`), reusable UI primitives & `useChartTheme` (`uiPrimitives.test.tsx`), Slice 0/8 health states (`/status`), custom 404 & `resolveApiUrl` (`App.test.tsx`), public landing page, interactive Live Studio timer/tasks/pulse sandbox, interactive Bento cards, FAQ accordion & SEO metadata (`LandingPage.test.tsx`), Slice 1 auth, password visibility toggle, collapsible sidebar, outage handling & query-cache purge on logout (`AuthFlow.test.tsx`), Slice 2 datetime utilities & task UI (`dateTime.test.ts`, `TasksPage.test.tsx`), Slice 3 focus timer sync, recovery, filtering & deletion (`focusTime.test.ts`, `FocusPage.test.tsx`), Slice 4 distraction logging & category filtering (`Distractions.test.tsx`), Slice 5 goals management & activity progress (`GoalsPage.test.tsx`), Slice 6 dashboard KPIs, Recharts trends & empty analytics states (`AnalyticsPage.test.tsx`), and Slice 7 profile/timezone settings, Light/Dark/System appearance selector, account deletion & calendar views (`SettingsPage.test.tsx`, `CalendarPage.test.tsx`) — **65 tests across 14 files**:
```powershell
cd frontend
npm.cmd run test
```

### TypeScript Type Check & Code-Split Production Build
```powershell
cd frontend
npm.cmd run typecheck
npm.cmd run build
```

---

## 3. Automated CI/CD (`.github/workflows/ci.yml`)

Pushes and pull requests to `main` execute two automated jobs in GitHub Actions without requiring external secrets:
- **`backend`**: Spins up a `postgres:16` service container (`pg_isready -U postgres` healthcheck), installs `backend/requirements.txt`, and runs `ruff check .`, `alembic upgrade head`, `alembic check`, and `pytest -v`.
- **`frontend`**: Installs dependencies via `npm ci` (`frontend/package-lock.json`) and runs `npm run typecheck`, `npm run test`, and `npm run build`.

---

## 4. Live Multi-Viewport & E2E Browser Verification (Local Stack)

Executed against live FastAPI (`127.0.0.1:8000`), Vite (`localhost:5173`), and PostgreSQL 16 (`521db29afa35`):
- **Responsive & Theme Sweep:** Verified all public and authenticated routes (`/`, `/status`, `404`, `/login`, `/register`, `/app`, `/tasks`, `/focus`, `/goals`, `/analytics`, `/calendar`, `/settings`, `/account`) across `1440×900`, `1280×800`, `768×1024`, and `375×812` in Light & Dark modes with zero console errors and zero horizontal overflow (catching and resolving authenticated mobile header truncation at `375px`).
- **Full E2E Lifecycle:** Registered a fresh disposable account, created/toggled/searched tasks, started/paused/resumed/reload-recovered a 25m focus session, logged a distraction, completed the session into history, created/updated/archived a goal, verified real DB metrics in Analytics & Calendar, updated settings & appearance, and permanently deleted the disposable account via `DELETE /api/v1/users/me` (`204 No Content`).
