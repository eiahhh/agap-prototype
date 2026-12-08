-- AGAP initial schema: everything the prototype kept in server memory.
-- Row Level Security is on for every table with no policies, so only the server (service role key)
-- can read or write. The browser never talks to the database directly.

-- Accounts --------------------------------------------------------------------------------------

create table users (
    id text primary key,
    email text not null unique check (email = lower(email)),
    password_hash text not null, -- scrypt "salt:hash", hex
    name text not null,
    role text not null check (role in ('cdrrmo', 'super_admin', 'it_staff')),
    employee_id text not null default '',
    status text not null default 'active' check (status in ('active', 'pending', 'deactivated')),
    created_at timestamptz not null default now(),
    last_signed_in_at timestamptz
);

create table account_requests (
    id uuid primary key default gen_random_uuid(),
    full_name text not null,
    email text not null check (email = lower(email)),
    role text not null check (role in ('cdrrmo', 'it_staff')),
    employee_id text not null,
    password_hash text not null,
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    created_at timestamptz not null default now(),
    reviewed_at timestamptz,
    reviewed_by text references users (id)
);
create index account_requests_status_idx on account_requests (status, created_at desc);

create table password_reset_requests (
    id uuid primary key default gen_random_uuid(),
    email text not null check (email = lower(email)),
    employee_id text not null,
    status text not null default 'pending' check (status in ('pending')),
    created_at timestamptz not null default now()
);

create table role_permissions (
    role text not null check (role in ('cdrrmo', 'super_admin', 'it_staff')),
    permission text not null,
    primary key (role, permission)
);

-- Sign-in ---------------------------------------------------------------------------------------

create table sessions (
    id text primary key,
    user_id text not null references users (id) on delete cascade,
    device text not null,
    ip text not null,
    created_at timestamptz not null default now(),
    last_active_at timestamptz not null default now(),
    expires_at timestamptz not null,
    closed_at timestamptz
);
create index sessions_open_idx on sessions (user_id) where closed_at is null;

create table lockouts (
    email text primary key check (email = lower(email)),
    failures timestamptz[] not null default '{}',
    locked_until timestamptz -- 'infinity' = locked until someone unlocks it
);

create table access_decisions (
    request_id bigint primary key, -- the system_activity entry of the lockout
    status text not null check (status in ('approved', 'denied')),
    decided_at timestamptz not null default now()
);

-- Announcements ---------------------------------------------------------------------------------

create table advisories (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    level text not null check (level in ('all', 'preschool_to_elementary', 'preschool_to_high_school', 'college')),
    coverage text not null,
    message text not null,
    status text not null check (status in ('draft', 'scheduled', 'published', 'cancelled')),
    scheduled_for timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    published_at timestamptz,
    cancelled_at timestamptz,
    updated_by text references users (id),
    failed_channels text[],
    revisions jsonb not null default '[]',
    last_sent_at timestamptz,
    archived_at timestamptz,
    archived_by text references users (id),
    review jsonb,
    review_log jsonb not null default '[]'
);
create index advisories_status_idx on advisories (status, updated_at desc);

create table notifications (
    id text primary key,
    kind text not null check (kind in ('weather', 'advisory', 'delivery', 'system')),
    title text not null,
    body text not null,
    created_at timestamptz not null default now(),
    href text,
    actor_id text references users (id)
);
create index notifications_created_idx on notifications (created_at desc);

create table notification_reads (
    notification_id text not null references notifications (id) on delete cascade,
    user_id text not null references users (id) on delete cascade,
    read_at timestamptz,
    dismissed_at timestamptz,
    primary key (notification_id, user_id)
);

create table notification_preferences (
    user_id text primary key references users (id) on delete cascade,
    muted_kinds text[] not null default '{}'
);

-- Logs ------------------------------------------------------------------------------------------

create table system_activity (
    id bigint generated always as identity primary key,
    at timestamptz not null default now(),
    kind text not null,
    actor text not null,
    actor_id text,
    detail text,
    target_type text check (target_type in ('user', 'announcement')),
    target_id text,
    ip text
);
create index system_activity_at_idx on system_activity (at desc);
create index system_activity_kind_idx on system_activity (kind, at desc);

create table page_views (
    id bigint generated always as identity primary key,
    at timestamptz not null default now(),
    user_id text not null,
    path text not null
);
create index page_views_at_idx on page_views (at desc);

-- Maintenance -----------------------------------------------------------------------------------

create table maintenance (
    id int primary key default 1 check (id = 1), -- a single row
    is_on boolean not null default false,
    message text not null,
    changed_at timestamptz,
    changed_by text
);

create table backups (
    id text primary key,
    created_at timestamptz not null default now(),
    created_by text not null,
    users int not null,
    announcements int not null,
    size_bytes int not null,
    restored_at timestamptz,
    data jsonb not null
);

-- Lock every table to the server ----------------------------------------------------------------

do $$
declare t text;
begin
    foreach t in array array[
        'users', 'account_requests', 'password_reset_requests', 'role_permissions', 'sessions', 'lockouts',
        'access_decisions', 'advisories', 'notifications', 'notification_reads', 'notification_preferences',
        'system_activity', 'page_views', 'maintenance', 'backups'
    ] loop
        execute format('alter table %I enable row level security', t);
    end loop;
end $$;
