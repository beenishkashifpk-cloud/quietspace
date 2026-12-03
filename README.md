# QuietSpace

**Design your time. Protect your focus. Achieve more.**

QuietSpace is a full-stack productivity and focus management platform built with **React 19, TypeScript, Vite, Tailwind CSS, Recharts, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, and PostgreSQL 16**. Its core differentiator is the **Focus Intelligence Engine**, which calculates every goal and analytics metric strictly from persisted database activity in the user's IANA timezone.

## Key Features (MVP Complete)

- **Public Experience (`/`, `/status`):** Accessible landing page, SEO/Open Graph metadata, `robots.txt`, `sitemap.xml`, custom 404 page, and live API/PostgreSQL health check (`/status`).
- **Session & Security (`/login`, `/register`):** Argon2id password hashing, server-managed `HttpOnly` session cookies (`SHA-256` token storage), strict `Origin`/`Referer` + `X-CSRF-Token` validation, and login/registration rate limiting.
- **Workspace Dashboard (`/app`) & Tasks (`/tasks`):** Live KPI summary, active session indicator, task CRUD with priorities, search, sorting, pagination, server-managed `completed_at`, and timezone-aware UTC↔local date handling.
- **Server-Synchronized Focus Timer (`/focus`):** Pomodoro (`preferred_focus_minutes`), Short Break (`preferred_break_minutes`), Long Break (`15m`), and custom (`1–240m`) intervals with optional task linking, pause-time exclusion, `planned_duration` capping, `visibilitychange` re-sync, idempotent `00:00` auto-complete, and finalized-only session history deletion.
- **Distraction Logger (`/focus`):** Quick interruption logging across 8 categories (`phone`, `social_media`, `notifications`, `noise`, `other_people`, `tiredness`, `personal_interruption`, `other`), category breakdown counts, filtering, and cascade ownership cleanup.
- **Activity-Backed Goals (`/goals`):** Daily, weekly, and monthly targets measuring live `focus_minutes`, `tasks_completed`, or `manual` progress inside timezone-bounded `[start_date, end_date]` windows, with archive snapshots.
- **Focus Intelligence & Calendar (`/analytics`, `/calendar`):** 12 real-data analytics metrics, daily/weekly/monthly Recharts trends, distraction breakdown charts, and Day/Week/Month due-date planning.
- **Profile, Timezone & Hard Account Deletion (`/settings`, `/account`):** Update name, verified email, IANA timezone, and default focus/break durations, rotate password across sessions, or permanently delete account data in one transaction.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS, React Router v7, TanStack Query v5, React Hook Form, Zod v4, Recharts 3
- **Backend:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Uvicorn, Argon2 (`argon2-cffi`)
- **Database:** PostgreSQL 16 (native Windows installation for local development)
- **Testing & Quality:** Pytest, HTTPX, Ruff, Vitest, React Testing Library, TypeScript (`tsc --noEmit`)

## Project Structure

- `frontend/` — React + TypeScript + Vite application (`vercel.json` proxy config included)
- `backend/` — FastAPI application, Alembic migrations, `Dockerfile`, and test suite
- `docs/` — [PRD](./docs/PRD.md), [Database](./docs/DATABASE.md), [API](./docs/API.md), [Security](./docs/SECURITY.md), [Testing](./docs/TESTING.md), [Deployment](./docs/DEPLOYMENT.md), [Roadmap](./docs/IMPLEMENTATION_ROADMAP.md), and [Progress](./docs/PROGRESS.md)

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

## Running Tests & Production Checks

See [docs/TESTING.md](./docs/TESTING.md) and [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for full test commands and Render + Vercel deployment setup.
