-- Live weather for Dasmariñas from Open-Meteo.

-- Every successful fetch: the city snapshot, each barangay point and the 24-hour outlook.
-- Only the last two days are kept; the daily records below are the long-term history.
create table weather_readings (
    id bigserial primary key,
    fetched_at timestamptz not null,
    observed_at timestamptz not null,
    snapshot jsonb not null,
    stations jsonb not null,
    outlook jsonb not null
);
create index weather_readings_fetched_at on weather_readings (fetched_at desc);

-- One row per day in Manila, saved from the readings and updated until the day is over.
create table weather_days (
    date date primary key,
    total_rainfall_mm numeric not null,
    peak_rainfall_mm_per_hr numeric not null,
    max_heat_index_c numeric not null,
    max_wind_kph numeric not null,
    wind_signal int not null,
    rainfall_warning text not null check (rainfall_warning in ('none', 'yellow', 'orange', 'red')),
    risk text not null check (risk in ('low', 'moderate', 'high', 'critical')),
    complete boolean not null default false, -- false while the day is still going
    updated_at timestamptz not null
);

-- The last fetch attempt, so a failing source isn't called on every page load.
create table weather_status (
    id int primary key default 1 check (id = 1), -- a single row
    last_attempt_at timestamptz,
    last_success_at timestamptz,
    last_error text
);

alter table weather_readings enable row level security;
alter table weather_days enable row level security;
alter table weather_status enable row level security;
