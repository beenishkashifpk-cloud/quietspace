# QuietSpace Database Design

## Entity Relationship Diagram (Slices 1–2)

```mermaid
erDiagram
    users ||--o{ sessions : owns
    users ||--o{ tasks : owns

    users {
        uuid id PK
        varchar name
        varchar email UK
        text password_hash
        varchar timezone
        int preferred_focus_minutes
        int preferred_break_minutes
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    sessions {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        varchar csrf_token
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
        timestamptz last_used_at
    }

    tasks {
        uuid id PK
        uuid user_id FK
        varchar title
        text description
        varchar priority
        varchar status
        timestamptz due_date
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }
```

## Applied Migrations

### Slice 1 — `59c299cbdf1a` (`create users and sessions tables`)
- **Tables:** `users`, `sessions`
- **Key constraints & indexes:**
  - `users.email` unique index (`ix_users_email`)
  - `users.preferred_focus_minutes` check (`1..180`) and `preferred_break_minutes` check (`1..60`)
  - `sessions.user_id` foreign key to `users.id` with `ON DELETE CASCADE`
  - `sessions.token_hash` unique index (`ix_sessions_token_hash`)
  - `sessions.expires_at` index (`ix_sessions_expires_at`) and composite index `(user_id, revoked_at)` (`ix_sessions_user_id_revoked_at`)

### Slice 2 — `4768e1a1f513` (`create tasks table`)
- **Table:** `tasks`
- **Key constraints & indexes:**
  - `tasks.user_id` foreign key to `users.id` with `ON DELETE CASCADE`
  - Composite unique constraint `uq_tasks_id_user_id` (`(id, user_id)`) for future Slice 3 composite foreign keys
  - `ck_tasks_priority_valid`: `priority IN ('low', 'medium', 'high', 'urgent')`
  - `ck_tasks_status_valid`: `status IN ('pending', 'in_progress', 'completed', 'cancelled')`
  - Indexes: `ix_tasks_user_id`, `ix_tasks_user_id_status`, `ix_tasks_user_id_due_date`, `ix_tasks_user_id_priority`
