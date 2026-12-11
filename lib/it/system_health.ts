// Health data for the IT Staff dashboard and System Monitoring, kept in Postgres
// (request_samples, server_errors and service_checks; supabase/migrations/0005_dumps_and_monitoring.sql).
// A deployment runs several short-lived server instances, so anything kept in one instance's memory
// would be partial and lost; the database is the one place they all share.
// No Next.js imports, so proxy.ts and instrumentation.ts can use it.

import { db, to_ms, to_timestamp } from "@/lib/db/client";

export type server_error = {
    at: number;
    path: string;
    message: string;
    digest?: string;
};

// Set by proxy.ts on every request it lets through, read by Response_timer.
export const request_start_header = "x-agap-request-start";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
// Samples and errors older than this are dropped.
export const health_retention_ms = 7 * day;

// Above these, the response time card asks for attention.
export const slow_response_ms = 1_000;

export async function record_response(duration_ms: number, at = Date.now()) {
    await db().query("insert into request_samples (at, duration_ms) values ($1, $2)", [to_timestamp(at), Math.max(0, Math.round(duration_ms))]);
    // About one write in fifty tidies up, so the table stays small without a separate job.
    if (Math.random() < 0.02) await prune_health(at);
}

export async function record_server_error(error: Omit<server_error, "at">, at = Date.now()) {
    await db().query("insert into server_errors (at, path, message, digest) values ($1, $2, $3, $4)", [
        to_timestamp(at),
        error.path.slice(0, 500),
        error.message.slice(0, 1000),
        error.digest ?? null,
    ]);
}

export async function prune_health(now = Date.now()) {
    const cutoff = to_timestamp(now - health_retention_ms);
    await db().query("delete from request_samples where at < $1", [cutoff]);
    await db().query("delete from server_errors where at < $1", [cutoff]);
    await db().query("delete from service_checks where at < $1", [to_timestamp(now - 30 * day)]);
}

export type health_status = "ok" | "attention";

export type system_health = {
    now: number;
    // Since the last time the web server or database was down, from the saved checks.
    // started_at is null before any check has been saved.
    uptime: { started_at: number | null; uptime_ms: number };
    errors: { last_24h: number; last_hour: number; latest?: server_error; status: health_status };
    response_time: { average_ms: number | null; p95_ms: number | null; samples: number; status: health_status };
};

async function up_since(now: number): Promise<number | null> {
    const [row] = await db().query<{ since: unknown }>(
        `select min(at) as since from service_checks
         where service in ('web', 'database') and at <= $1
           and at > coalesce((select max(at) from service_checks where service in ('web', 'database') and status = 'down' and at <= $1), '-infinity')`,
        [to_timestamp(now)],
    );
    return row?.since ? to_ms(row.since) : null;
}

// Everything the health cards show, read at one moment.
export async function get_system_health(now = Date.now()): Promise<system_health> {
    const since_day = to_timestamp(now - day);
    const until = to_timestamp(now);
    const errors = await db().query("select at, path, message, digest from server_errors where at > $1 and at <= $2 order by at, id", [since_day, until]);
    const durations = (
        await db().query<{ duration_ms: number }>("select duration_ms from request_samples where at > $1 and at <= $2 order by duration_ms", [
            to_timestamp(now - hour),
            until,
        ])
    ).map((row) => Number(row.duration_ms));

    const recent_errors: server_error[] = errors.map((row) => ({
        at: to_ms(row.at),
        path: String(row.path),
        message: String(row.message),
        ...(row.digest ? { digest: String(row.digest) } : {}),
    }));
    const last_hour_errors = recent_errors.filter((error) => error.at > now - hour);
    const average_ms = durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : null;
    const p95_ms = durations.length ? Math.round(durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)]) : null;
    const started_at = await up_since(now);

    return {
        now,
        uptime: { started_at, uptime_ms: started_at === null ? 0 : Math.max(0, now - started_at) },
        errors: {
            last_24h: recent_errors.length,
            last_hour: last_hour_errors.length,
            latest: recent_errors.at(-1),
            status: last_hour_errors.length > 0 ? "attention" : "ok",
        },
        response_time: {
            average_ms,
            p95_ms,
            samples: durations.length,
            status: p95_ms !== null && p95_ms > slow_response_ms ? "attention" : "ok",
        },
    };
}

export type hourly_bucket = {
    start: number; // start of the hour
    requests: number;
    average_ms: number | null; // null when no pages loaded that hour
    errors: number;
    error_rate_pct: number | null; // server errors per page load, null when nothing loaded
};

// One bucket per hour for the last `hours` hours, oldest first; the last bucket is the current hour so far.
export async function get_hourly_trend(now = Date.now(), hours = 24): Promise<hourly_bucket[]> {
    const current_hour = Math.floor(now / hour) * hour;
    const first = current_hour - (hours - 1) * hour;
    const range = [to_timestamp(first), to_timestamp(now)];
    const samples = (await db().query("select at, duration_ms from request_samples where at >= $1 and at <= $2", range)).map((row) => ({
        at: to_ms(row.at),
        duration_ms: Number(row.duration_ms),
    }));
    const error_times = (await db().query("select at from server_errors where at >= $1 and at <= $2", range)).map((row) => to_ms(row.at));

    return Array.from({ length: hours }, (_, index) => {
        const start = first + index * hour;
        const in_bucket = (at: number) => at >= start && at < start + hour;
        const durations = samples.filter((sample) => in_bucket(sample.at)).map((sample) => sample.duration_ms);
        const error_count = error_times.filter(in_bucket).length;
        return {
            start,
            requests: durations.length,
            average_ms: durations.length ? Math.round(durations.reduce((sum, ms) => sum + ms, 0) / durations.length) : null,
            errors: error_count,
            error_rate_pct: durations.length ? Math.min(100, (error_count / durations.length) * 100) : null,
        };
    });
}

// "3d 4h", "2h 15m", "12m", "under a minute"
export function format_duration(ms: number): string {
    const minutes = Math.floor(ms / minute);
    if (minutes < 1) return "under a minute";
    const days = Math.floor(minutes / (24 * 60));
    const hours = Math.floor((minutes % (24 * 60)) / 60);
    const rest = minutes % 60;
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${rest}m`;
    return `${rest}m`;
}
