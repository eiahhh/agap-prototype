-- Card 3: backups become database dumps kept outside the database, and System Monitoring keeps its
-- history in the database instead of server memory (deployments run many short-lived instances).

-- Backups ----------------------------------------------------------------------------------------
-- The dump itself now lives in backup storage (Vercel Blob); this table only lists the files.
-- Old backups held their data in this table and have no file, so they are removed.
delete from backups;
alter table backups drop column data;
alter table backups
    add column file text not null,          -- the file's name in backup storage
    add column storage text not null,       -- which storage holds it, e.g. "Vercel Blob"
    add column sha256 text not null,        -- checked before a restore
    add column tables int not null,
    add column rows int not null,
    add column trigger text not null default 'manual' check (trigger in ('manual', 'scheduled'));
alter table backups alter column size_bytes type bigint;

-- The last scheduled run, so System Monitoring and the Maintenance page can tell a missed one.
create table backup_runs (
    id bigint generated always as identity primary key,
    at timestamptz not null,
    trigger text not null check (trigger in ('manual', 'scheduled')),
    ok boolean not null,
    backup_id text,
    error text
);
create index backup_runs_at_idx on backup_runs (at desc);

-- Monitoring -------------------------------------------------------------------------------------
create table request_samples (
    id bigint generated always as identity primary key,
    at timestamptz not null,
    duration_ms int not null
);
create index request_samples_at_idx on request_samples (at desc);

create table server_errors (
    id bigint generated always as identity primary key,
    at timestamptz not null,
    path text not null,
    message text not null,
    digest text
);
create index server_errors_at_idx on server_errors (at desc);

-- One row per service per health check, for the uptime figures.
create table service_checks (
    id bigint generated always as identity primary key,
    at timestamptz not null,
    service text not null,
    status text not null check (status in ('operational', 'degraded', 'down')),
    latency_ms int,
    note text not null
);
create index service_checks_at_idx on service_checks (at desc);

alter table backup_runs enable row level security;
alter table request_samples enable row level security;
alter table server_errors enable row level security;
alter table service_checks enable row level security;
