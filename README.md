# QuietSpace

**Design your time. Protect your focus. Achieve more.**

QuietSpace is a full-stack productivity and focus management platform built with **React, TypeScript, Vite, Tailwind CSS, FastAPI, SQLAlchemy, Alembic, and PostgreSQL**. Its core differentiator is the **Focus Intelligence Engine**, which calculates productivity metrics exclusively from real recorded database activity.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query
- **Backend:** Python 3.13, FastAPI, Pydantic, SQLAlchemy 2, Alembic, Uvicorn
- **Database:** PostgreSQL 16 (native Windows installation for local development)
- **Testing & Quality:** Pytest, HTTPX, Ruff, Vitest, React Testing Library, TypeScript

## Project Structure

- `frontend/` — React + TypeScript + Vite application
- `backend/` — FastAPI application, Alembic migrations, and backend tests
- `docs/` — Product requirements, testing guide, and architecture/API docs

## Local Setup (Windows)

### 1. Database (PostgreSQL 16)
Install PostgreSQL 16 natively on Windows and create a database named `quietspace`:
```sql
CREATE DATABASE quietspace;
```
Copy `.env.example` to `.env` at the repository root and set your PostgreSQL password in `DATABASE_URL`.

### 2. Backend Setup
```powershell
py -3.13 -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements.txt
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 3. Frontend Setup
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Visit `http://localhost:5173`. Vite proxies `/api/*` requests to `http://localhost:8000`.
