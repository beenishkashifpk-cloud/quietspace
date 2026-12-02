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
Covers real DB health (`SELECT 1`), registration, login/session rotation, logout/expiry revocation, strict `Origin`/`Referer` + CSRF enforcement, password change session revocation, and rate limiting:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -m integration -v
```

### Backend Linter (`ruff`)
```powershell
cd backend
.\.venv\Scripts\ruff.exe check .
```

## Frontend Tests & Type Checks (`frontend/`)

### Vitest + React Testing Library
Covers Slice 0 health states and Slice 1 registration, login, logout CSRF header, route protection, and network/server outage error handling with retry:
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
