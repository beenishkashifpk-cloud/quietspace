"""Guarded Alembic build runner for Vercel deployments.

Skips automatic database migrations on Vercel Preview builds unless
ALLOW_PREVIEW_MIGRATIONS=true is explicitly set for an isolated Preview DB branch.
"""

import os
import subprocess
import sys
from collections.abc import Mapping


def should_run_migrations(env: Mapping[str, str]) -> bool:
    """Return False for Vercel Preview deployments unless explicitly opted in."""
    vercel_env = env.get("VERCEL_ENV", "").strip().lower()
    if vercel_env == "preview":
        return env.get("ALLOW_PREVIEW_MIGRATIONS", "").strip().lower() == "true"
    return True


def main() -> int:
    """Execute Alembic migrations when allowed for the target environment."""
    if not should_run_migrations(os.environ):
        print(
            "Skipping Alembic migrations on Vercel Preview build "
            "(set ALLOW_PREVIEW_MIGRATIONS=true only with an isolated Preview DB branch)."
        )
        return 0

    completed = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        check=False,
    )
    return completed.returncode


if __name__ == "__main__":
    raise SystemExit(main())
