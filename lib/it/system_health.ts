// PROTOTYPE ONLY: health samples are kept in server memory and are lost on restart.
// Replace with a real monitoring service before production. No Next.js imports, so proxy.ts and
// instrumentation.ts can use it.
//
// Kept on globalThis because the proxy, instrumentation and pages can load separate copies of
// this module; they all need to write to the same store.

export type server_error = {
    at: number;
    path: string;
    message: string;
    digest?: string;
};

type health_store = {
    started_at: number;
    responses: { at: number; duration_ms: number }[];
    errors: server_error[];
};

// Set by proxy.ts on every request it lets through, read by Response_timer.
export const request_start_header = "x-agap-request-start";

// Enough for a day of page loads on a small portal; older samples drop off first.
const max_samples = 5_000;
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

// Above these, the response time card asks for attention.
export const slow_response_ms = 1_000;

const global_store = globalThis as typeof globalThis & { __agap_system_health?: health_store };

function store(): health_store {
    global_store.__agap_system_health ??= { started_at: Date.now(), responses: [], errors: [] };
    return global_store.__agap_system_health;
}

// Called once when the server starts (instrumentation.ts).
export function mark_server_started(at = Date.now()) {
    store().started_at = at;
}

export function record_response(duration_ms: number, at = Date.now()) {
    const { responses } = store();
    responses.push({ at, duration_ms });
    if (responses.length > max_samples) responses.splice(0, responses.length - max_samples);
}

export function record_server_error(error: Omit<server_error, "at">, at = Date.now()) {
    const { errors } = store();
    errors.push({ ...error, at });
    if (errors.length > max_samples) errors.splice(0, errors.length - max_samples);
}

export type health_status = "ok" | "attention";

export type system_health = {
    now: number;
    uptime: { started_at: number; uptime_ms: number };
    errors: { last_24h: number; last_hour: number; latest?: server_error; status: health_status };
    response_time: { average_ms: number | null; p95_ms: number | null; samples: number; status: health_status };
};

// Everything the health cards show, read at one moment.
export function get_system_health(now = Date.now()): system_health {
    const { started_at, responses, errors } = store();

    const recent_errors = errors.filter((error) => error.at > now - day);
    const last_hour_errors = recent_errors.filter((error) => error.at > now - hour);

    const durations = responses
        .filter((sample) => sample.at > now - hour)
        .map((sample) => sample.duration_ms)
        .sort((a, b) => a - b);
    const average_ms = durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : null;
    const p95_ms = durations.length ? Math.round(durations[Math.min(durations.length - 1, Math.ceil(durations.length * 0.95) - 1)]) : null;

    return {
        now,
        uptime: { started_at, uptime_ms: Math.max(0, now - started_at) },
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
export function get_hourly_trend(now = Date.now(), hours = 24): hourly_bucket[] {
    const { responses, errors } = store();
    const current_hour = Math.floor(now / hour) * hour;

    return Array.from({ length: hours }, (_, index) => {
        const start = current_hour - (hours - 1 - index) * hour;
        const in_bucket = (at: number) => at >= start && at < start + hour && at <= now;
        const durations = responses.filter((sample) => in_bucket(sample.at)).map((sample) => sample.duration_ms);
        const error_count = errors.filter((error) => in_bucket(error.at)).length;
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

// Test helper.
export function reset_system_health(started_at = Date.now()) {
    global_store.__agap_system_health = { started_at, responses: [], errors: [] };
}
