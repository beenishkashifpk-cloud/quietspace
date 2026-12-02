# Contributing to QuietSpace

## Development Workflow

1. Work in **one approved vertical slice at a time**.
2. Keep commits small and descriptive using conventional prefixes (`feat:`, `fix:`, `test:`, `security:`, `docs:`, `chore:`).
3. Never commit `.env` files, passwords, tokens, or real user data.
4. Always run backend tests (`pytest`), linter (`ruff`), frontend tests (`vitest`), and TypeScript checks (`tsc --noEmit`) before completing a slice.

## Slice Definition of Done

A slice is complete only when:
- Backend endpoints, validation, and ownership checks are implemented.
- Frontend UI states (loading, empty, error, success) work with real API responses.
- Automated tests pass against the real components (and real PostgreSQL for DB tests).
- Documentation (`docs/`) is updated for any new endpoints or schema changes.
