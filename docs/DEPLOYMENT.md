# QuietSpace Deployment Guide

This guide covers deploying QuietSpace with **Vercel** (frontend), **Render** (FastAPI Docker backend), and **managed PostgreSQL 16**.

## 1. Architecture & Same-Origin Cookie Proxy

QuietSpace uses server-managed **`HttpOnly; SameSite=Lax` cookies** plus `X-CSRF-Token` headers and strict `Origin` verification (`verify_origin`).  
To preserve same-origin cookie behavior cleanly across modern browsers without exposing third-party cookie issues, deploy the frontend on Vercel and proxy `/api/*` requests through [`frontend/vercel.json`](../frontend/vercel.json) to your Render backend URL.

## 2. Database (PostgreSQL 16)

1. Provision a PostgreSQL 16 database (for example, via `render.yaml` or Supabase/Neon/Render Managed PostgreSQL).
2. Ensure the SQLAlchemy connection string uses the `psycopg` driver scheme:
   ```env
   DATABASE_URL=postgresql+psycopg://<USER>:<PASSWORD>@<HOST>:5432/<DB_NAME>?sslmode=require
   ```
3. Alembic runs automatically at container startup (`alembic upgrade head` in `backend/Dockerfile`), applying all schema revisions cleanly (`59c299cbdf1a` -> `4768e1a1f513` -> `98539b47c9f3` -> `c4f20caf5078` -> `521db29afa35`).

## 3. Backend Deployment (Render Docker Web Service)

1. Create a Render Web Service pointed at `backend/` using [`backend/Dockerfile`](../backend/Dockerfile) or import [`render.yaml`](../render.yaml).
2. Configure environment variables:
   - `APP_ENV=production`
   - `COOKIE_SECURE=true`
   - `CORS_ORIGINS=https://your-vercel-domain.vercel.app` (comma-separated, no trailing slash, never `*`)
   - `DATABASE_URL=postgresql+psycopg://...`
   - `SESSION_TTL_HOURS=168`
   - `AUTH_RATE_LIMIT_MAX_ATTEMPTS=5`
   - `AUTH_RATE_LIMIT_WINDOW_SECONDS=60`
3. Render checks `GET /api/v1/health` (`200 OK` when connected to PostgreSQL, `503 Service Unavailable` otherwise).
4. Note: OpenAPI docs (`/api/docs`) are automatically disabled when `APP_ENV=production`.

## 4. Frontend Deployment (Vercel)

1. Update the destination URL in [`frontend/vercel.json`](../frontend/vercel.json):
   ```json
   "destination": "https://your-render-service.onrender.com/api/:path*"
   ```
2. Set Vercel project **Root Directory** to `frontend`.
3. Build command: `npm run build` · Output directory: `dist`.
4. Ensure your Vercel production origin (`https://your-vercel-domain.vercel.app`) matches `CORS_ORIGINS` on the backend so `Origin` and CSRF verification pass cleanly.

## 5. Production Verification Checklist

- Visit `https://your-domain/` (public landing page) and `https://your-domain/status` (`API Status: ok · Database: connected`).
- Verify `https://your-domain/robots.txt` and `https://your-domain/sitemap.xml` are served.
- Register a test user, create a task, start/pause/complete a focus timer, log a distraction, create a goal, inspect `/analytics`, update timezone in `/settings`, and confirm account deletion removes all user records cleanly.
