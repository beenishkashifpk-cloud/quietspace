# QuietSpace Database Design

## Entity Relationship Diagram (Slice 1)

```mermaid
erDiagram
    users ||--o{ sessions : owns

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
```

## Slice 1 Migration

- **Revision:** `59c299cbdf1a` (`create users and sessions tables`)
- **Tables created:** `users`, `sessions`
- **Key constraints & indexes:**
  - `users.email` unique index (`ix_users_email`)
  - `users.preferred_focus_minutes` check (`1..180`) and `preferred_break_minutes` check (`1..60`)
  - `sessions.user_id` foreign key to `users.id` with `ON DELETE CASCADE`
  - `sessions.token_hash` unique index (`ix_sessions_token_hash`)
  - `sessions.expires_at` index (`ix_sessions_expires_at`) and composite index `(user_id, revoked_at)` (`ix_sessions_user_id_revoked_at`)
