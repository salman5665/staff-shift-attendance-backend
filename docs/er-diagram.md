# Entity-Relationship Diagram — Staff Shift & Attendance Backend

This Mermaid ER diagram describes the normalized relational schema for the D2C ethnic-wear brand's Stage 1 backend. You can open this file in any Mermaid-compatible Markdown viewer or paste the diagram block into [Mermaid Live Editor](https://mermaid.live) to export as PNG or SVG.

```mermaid
erDiagram
    STORES {
        string id PK
        string name
        string code UK
        string type "WAREHOUSE | PACKAGING_HUB | FLAGSHIP_STORE | POPUP_STORE"
        string city
        string address
        string timezone
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    USERS {
        string id PK
        string name
        string email UK
        string password_hash
        string role "ADMIN | MANAGER | STAFF"
        string department "WAREHOUSE | PACKAGING | STORE | OPERATIONS"
        string store_id FK "nullable"
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    OVERTIME_RULES {
        string id PK
        string name
        string department "nullable: WAREHOUSE | PACKAGING | STORE | OPERATIONS"
        string store_id FK "nullable"
        int daily_threshold_minutes
        int weekly_threshold_minutes
        float overtime_multiplier
        float weekend_multiplier
        boolean is_default
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    SHIFTS {
        string id PK
        string staff_id FK
        string store_id FK
        string created_by_id FK
        datetime start_time
        datetime end_time
        int break_minutes
        string role_department "WAREHOUSE | PACKAGING | STORE | OPERATIONS"
        string status "SCHEDULED | CANCELLED"
        string notes "nullable"
        datetime created_at
        datetime updated_at
    }

    ATTENDANCE_RECORDS {
        string id PK
        string staff_id FK
        string shift_id FK "nullable"
        string store_id FK
        string overtime_rule_id FK "nullable"
        datetime check_in
        datetime check_out "nullable"
        int break_minutes
        string status "CHECKED_IN | COMPLETED | LATE | ABSENT | HALF_DAY"
        int regular_minutes
        int overtime_minutes
        string notes "nullable"
        datetime created_at
        datetime updated_at
    }

    STORES ||--o{ USERS : "employs"
    STORES ||--o{ SHIFTS : "hosts"
    STORES ||--o{ ATTENDANCE_RECORDS : "logs_at"
    STORES ||--o{ OVERTIME_RULES : "scopes"
    USERS ||--o{ SHIFTS : "assigned_to (staff_id)"
    USERS ||--o{ SHIFTS : "creates (created_by_id)"
    USERS ||--o{ ATTENDANCE_RECORDS : "records"
    SHIFTS ||--o{ ATTENDANCE_RECORDS : "tracks"
    OVERTIME_RULES ||--o{ ATTENDANCE_RECORDS : "governs"
```
