# QuietSpace

**Design your time. Protect your focus. Achieve more.**

QuietSpace is a full-stack productivity and focus management platform built with **React 19, TypeScript, Vite, Tailwind CSS, Recharts, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, and PostgreSQL 16**. Its core differentiator is the **Focus Intelligence Engine**, which calculates every goal and analytics metric strictly from persisted database activity in the user's IANA timezone.

---

## Project & Readiness Status

- **Implemented & Tested Locally:** Complete full-stack MVP + Atmospheric Frosted Crystal UI redesign + production hardening (verified locally against PostgreSQL 16, FastAPI, and Vite across `58` backend tests and `65` frontend tests).
- **CI/CD Automated:** GitHub Actions workflow configured at [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) (`ruff check`, `alembic upgrade head`, `alembic check`, `pytest -v`, `npm run typecheck`, `npm run test`, `npm run build`).
- **Deployment Configured (Not Yet Live Deployed):** [`render.yaml`](./render.yaml), [`backend/Dockerfile`](./backend/Dockerfile), and [`frontend/vercel.json`](./frontend/vercel.json) are production-configured; live deployment to Render + Vercel awaits manual user setup (see [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)).

---

## Key Features

- **Public Experience (`/`, `/status`):** Interactive hero Live Studio demo (Pomodoro presets, pulse-ring countdown, tasks & weekly momentum), bespoke visuals, concise FAQ accordion, SEO/Open Graph metadata, `robots.txt`, `sitemap.xml`, custom 404 page, and live API/PostgreSQL health check (`/status`).
- **Session & Security (`/login`, `/register`):** Argon2id password hashing, server-managed `HttpOnly; SameSite=Lax` session cookies (`SHA-256` token storage), strict `Origin`/`Referer` + `X-CSRF-Token` validation, bounded per-IP sliding-window rate limiting (`--proxy-headers` aware), production `HSTS` + `Cache-Control: no-store`, and client query-cache isolation on auth changes.
- **Workspace Dashboard (`/app`) & Tasks (`/tasks`):** Ambient frosted crystal UI with Light, Dark, and System themes, live KPI summary, active session indicator, task CRUD with priorities, search, sorting, pagination, server-managed `completed_at`, and timezone-aware UTC↔local date handling.
- **Server-Synchronized Focus Timer (`/focus`):** Pomodoro (`preferred_focus_minutes`), Short Break (`preferred_break_minutes`), Long Break (`15m`), and custom (`1–240m`) intervals with optional task linking, Zen Focus Mode, pause-time exclusion, `planned_duration` capping, `visibilitychange` re-sync, idempotent `00:00` auto-complete, and finalized-only session history deletion.
- **Distraction Logger (`/focus`):** Quick interruption logging across 8 categories (`phone`, `social_media`, `notifications`, `noise`, `other_people`, `tiredness`, `personal_interruption`, `other`), category breakdown counts, filtering, and cascade ownership cleanup.
- **Activity-Backed Goals (`/goals`):** Daily, weekly, and monthly targets measuring live `focus_minutes`, `tasks_completed`, or `manual` progress inside timezone-bounded `[start_date, end_date]` windows, with archive snapshots.
- **Focus Intelligence & Calendar (`/analytics`, `/calendar`):** 12 real-data analytics metrics, daily/weekly/monthly Recharts trends, distraction breakdown charts, and Day/Week/Month due-date planning.
- **Profile, Timezone & Hard Account Deletion (`/settings`, `/account`):** Update name, verified email, IANA timezone, and default focus/break durations, switch Light/Dark/System appearance, rotate password across sessions, or permanently delete account data in one rate-limited ACID transaction.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6 (route + vendor code-splitting), Tailwind CSS, React Router v7, TanStack Query v5, React Hook Form, Zod v4, Recharts 3
- **Backend:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Uvicorn, Argon2 (`argon2-cffi`), Psycopg 3
- **Database:** PostgreSQL 16 (native Windows installation for local development; managed PostgreSQL 16 on Render for production)
- **Testing & Quality:** Pytest, HTTPX, Ruff, Vitest, React Testing Library, TypeScript (`tsc --noEmit`), GitHub Actions

---

## Project Structure

- `frontend/` — React + TypeScript + Vite application (`vercel.json` proxy + SPA fallback + cache/security headers)
- `backend/` — FastAPI application, Alembic migrations, `Dockerfile`, and test suite
- `.github/workflows/ci.yml` — Automated backend + PostgreSQL 16 + frontend CI checks
- `render.yaml` — Render Blueprint linking managed PostgreSQL 16 (`quietspace-db`) and Docker web service (`quietspace-api`)
- `docs/` — [PRD](./docs/PRD.md), [Database](./docs/DATABASE.md), [API](./docs/API.md), [Security](./docs/SECURITY.md), [Testing](./docs/TESTING.md), [Deployment](./docs/DEPLOYMENT.md), [Final Production Audit](./docs/FINAL_PRODUCTION_AUDIT.md), [Final Production Roadmap](./docs/FINAL_PRODUCTION_ROADMAP.md), and [Progress](./docs/PROGRESS.md)

---

## Local Setup (Windows)

### 1. Database (PostgreSQL 16)
Install PostgreSQL 16 natively on Windows and create a database named `quietspace`:
```sql
CREATE DATABASE quietspace;
```
Copy `.env.example` to `.env` at the repository root and set your PostgreSQL password in `DATABASE_URL`.

### 2. Backend Setup & Migrations
```powershell
py -3.13 -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements.txt
cd backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 3. Frontend Setup
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Visit `http://localhost:5173`. Vite proxies `/api/*` requests to `http://localhost:8000`.

---

## Running Tests & Deploying

- Local test commands & CI matrix: [docs/TESTING.md](./docs/TESTING.md)
- Production Vercel + Render + PostgreSQL 16 runbook: [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)
- Final audit & readiness status: [docs/FINAL_PRODUCTION_AUDIT.md](./docs/FINAL_PRODUCTION_AUDIT.md)
