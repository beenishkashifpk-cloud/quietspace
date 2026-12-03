# QuietSpace Database Design

## Entity Relationship Diagram (Slices 1–5)

```mermaid
erDiagram
    users ||--o{ sessions : owns
    users ||--o{ tasks : owns
    users ||--o{ focus_sessions : owns
    users ||--o{ distractions : owns
    users ||--o{ goals : sets
    tasks ||--o{ focus_sessions : "tracks focus for"
    focus_sessions ||--o{ distractions : "logs interruptions"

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

    focus_sessions {
        uuid id PK
        uuid user_id FK
        uuid task_id FK
        varchar session_type
        int planned_duration
        int actual_duration
        varchar status
        timestamptz started_at
        timestamptz paused_at
        int total_paused_seconds
        timestamptz ended_at
        timestamptz created_at
        timestamptz updated_at
    }

    distractions {
        uuid id PK
        uuid focus_session_id FK
        uuid user_id FK
        varchar category
        text note
        timestamptz logged_at
        timestamptz created_at
    }

    goals {
        uuid id PK
        uuid user_id FK
        varchar title
        text description
        varchar period_type
        varchar metric_type
        int target_value
        int current_value
        date start_date
        date end_date
        varchar status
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
  - Composite unique constraint `uq_tasks_id_user_id` (`(id, user_id)`)
  - `ck_tasks_priority_valid`: `priority IN ('low', 'medium', 'high', 'urgent')`
  - `ck_tasks_status_valid`: `status IN ('pending', 'in_progress', 'completed', 'cancelled')`
  - Indexes: `ix_tasks_user_id`, `ix_tasks_user_id_status`, `ix_tasks_user_id_due_date`, `ix_tasks_user_id_priority`

### Slice 3 — `98539b47c9f3` (`create focus_sessions table`)
- **Table:** `focus_sessions`
- **Key constraints & indexes:**
  - `focus_sessions.user_id` foreign key to `users.id` with `ON DELETE CASCADE`
  - Composite foreign key `fk_focus_sessions_task_user` (`(task_id, user_id) -> tasks(id, user_id) ON DELETE SET NULL (task_id)`) ensuring cross-user task isolation while preserving focus history when a task is deleted
  - Composite unique constraint `uq_focus_sessions_id_user_id` (`(id, user_id)`) for Slice 4 `distractions`
  - Partial unique index `uq_focus_sessions_one_active_per_user` (`(user_id) WHERE status IN ('active', 'paused')`)
  - Check constraints for `session_type`, `status`, `planned_duration` (`60..14400`), `actual_duration >= 0`, `total_paused_seconds >= 0`, and paused-timestamp invariant
  - Indexes: `ix_focus_sessions_task_id`, `ix_focus_sessions_user_id`, `ix_focus_sessions_user_id_started_at`, `ix_focus_sessions_user_id_status`

### Slice 4 — `c4f20caf5078` (`create distractions table`)
- **Table:** `distractions`
- **Key constraints & indexes:**
  - `distractions.user_id` foreign key to `users.id` with `ON DELETE CASCADE`
  - Composite foreign key `fk_distractions_session_user` (`(focus_session_id, user_id) -> focus_sessions(id, user_id) ON DELETE CASCADE`) guaranteeing strict cross-user ownership at the database level
  - `ck_distractions_category_valid`: `phone | social_media | notifications | noise | other_people | tiredness | personal_interruption | other`
  - `ck_distractions_note_length`: optional text up to `500` characters
  - Indexes: `ix_distractions_focus_session_id`, `ix_distractions_user_id`, `ix_distractions_user_id_category`, `ix_distractions_user_id_logged_at`

### Slice 5 — `521db29afa35` (`create goals table`)
- **Table:** `goals`
- **Key constraints & indexes:**
  - `goals.user_id` foreign key to `users.id` with `ON DELETE CASCADE`
  - `ck_goals_period_type_valid`: `daily | weekly | monthly`
  - `ck_goals_metric_type_valid`: `focus_minutes | tasks_completed | manual`
  - `ck_goals_status_valid`: `active | completed | archived`
  - `ck_goals_target_value_positive` (`1..100000`), `ck_goals_current_value_non_negative` (`0..1000000`), `ck_goals_date_range_valid` (`end_date >= start_date`)
  - Indexes: `ix_goals_user_id`, `ix_goals_user_id_status`, `ix_goals_user_id_dates`
