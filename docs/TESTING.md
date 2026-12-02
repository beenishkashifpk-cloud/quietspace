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
Covers real DB health (`SELECT 1`), Slice 1 auth/security (`register`, `login`/session rotation, `logout`/expiry revocation, strict `Origin`/`Referer` + CSRF, password change, rate limiting), and Slice 2 task CRUD, completion lifecycle, filtering/search/pagination, and IDOR ownership isolation:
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
Covers:
- Slice 0 health states (`App.test.tsx`)
- Slice 1 registration, login, logout CSRF header, route protection, and network/server outage handling (`AuthFlow.test.tsx`)
- Slice 2 datetime UTC/local utilities (`dateTime.test.ts`) and task CRUD, filters, sort, pagination, delete confirmation, and `401` session expiry recovery (`TasksPage.test.tsx`)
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
