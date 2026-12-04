# QuietSpace Testing Guide

## Backend Tests (`backend/`)

### Full Backend Suite (Unit, Security & PostgreSQL Integration)
Requires running PostgreSQL 16 and `.env` with `DATABASE_URL`:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

### Unit & Schema Security Tests Only (no database required)
```powershell
cd backend
.\.venv\Scripts\pytest.exe -m "not integration" -v
```

### PostgreSQL Integration Tests Only
Covers real DB health (`SELECT 1`), Slice 1 auth/security (`register`, `login`/session rotation, `logout`/expiry revocation, strict `Origin`/`Referer` + CSRF, password change, rate limiting), Slice 2 task CRUD/completion/filtering/IDOR isolation, and Slice 3 focus lifecycle, pause-time exclusion, duration capping, concurrent start/complete locks, refresh recovery, `DELETE` status restrictions, and task deletion `SET NULL` preservation:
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

## Frontend Tests & Type Checks (`frontend/`)

### Vitest + React Testing Library
Covers theme persistence & OS media sync (`ThemeContext.test.tsx`), reusable UI primitives & `useChartTheme` (`uiPrimitives.test.tsx`), Slice 0/8 health states (`/status`) & custom 404 (`App.test.tsx`), public landing page, interactive hero showcase tabs, FAQ accordion & SEO metadata (`LandingPage.test.tsx`), Slice 1 auth, password visibility toggle, collapsible sidebar & outage handling (`AuthFlow.test.tsx`), Slice 2 datetime utilities & task UI (`dateTime.test.ts`, `TasksPage.test.tsx`), Slice 3 focus timer sync, recovery, filtering & deletion (`focusTime.test.ts`, `FocusPage.test.tsx`), Slice 4 distraction logging & category filtering (`Distractions.test.tsx`), Slice 5 goals management & activity progress (`GoalsPage.test.tsx`), Slice 6 dashboard KPIs, Recharts trends & empty analytics states (`AnalyticsPage.test.tsx`), and Slice 7 profile/timezone settings, Light/Dark/System appearance selector, account deletion & calendar views (`SettingsPage.test.tsx`, `CalendarPage.test.tsx`) — **62 tests across 14 files**:
```powershell
cd frontend
npm.cmd run test
```

### TypeScript Type Check & Production Build
```powershell
cd frontend
npm.cmd run typecheck
npm.cmd run build
```
