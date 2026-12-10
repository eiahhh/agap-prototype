// Health checks for the services AGAP depends on, for the IT Staff System Monitoring page.
//
// The database check queries the real Postgres and reports its size and connections. The backups
// check reads the last backup run. The SMS gateway is still simulated by the announcement delivery
// tracker, so that check probes it. Every check is saved to the service_checks table, which the
// uptime figures are worked out from, so they survive restarts and are shared by every server instance.

import { sign_session, verify_session } from "@/lib/auth/session_token";
import { list_advisories } from "@/lib/cdrrmo/advisories";
import { db, to_timestamp } from "@/lib/db/client";
import { format_backup_size, get_backup_status } from "./backups";
import { channel_deliveries } from "@/lib/cdrrmo/announcement_tracker";
import { get_live_weather } from "@/lib/weather/store";
import { get_system_health, slow_response_ms } from "./system_health";

export const service_ids = ["web", "database", "sms", "auth", "weather", "backups"] as const;
export type service_id = (typeof service_ids)[number];

export type service_status = "operational" | "degraded" | "down";

export const service_status_labels: Record<service_status, string> = {
    operational: "Operational",
    degraded: "Degraded",
    down: "Down",
};

export const service_info: Record<service_id, { name: string; description: string }> = {
    web: { name: "Web server", description: "Public and staff portal" },
    database: { name: "Database", description: "Primary records store" },
    sms: { name: "SMS notification service", description: "Advisory text blasts" },
    auth: { name: "Authentication", description: "Sign-in and sessions" },
    weather: { name: "Weather data service", description: "Open-Meteo readings for Dasmariñas" },
    backups: { name: "Backups", description: "Daily database dumps in backup storage" },
};

export type service_check = {
    id: service_id;
    status: service_status;
    latency_ms: number | null; // null when the service has nothing to time
    note: string; // why it has this status, shown under the name and in alerts
};

// A probe slower than this marks an internal service as degraded.
export const slow_probe_ms = 250;

const hour = 60 * 60_000;
const day = 24 * hour;

async function timed<T>(probe: () => T | Promise<T>): Promise<{ value: T; ms: number }> {
    const started = performance.now();
    const value = await probe();
    return { value, ms: performance.now() - started };
}

function from_probe(id: service_id, ms: number, ok_note: string): service_check {
    const latency_ms = Math.round(ms * 10) / 10;
    return ms > slow_probe_ms
        ? { id, status: "degraded", latency_ms, note: `Responding slowly (${Math.round(ms)} ms)` }
        : { id, status: "operational", latency_ms, note: ok_note };
}

function failed(id: service_id, error: unknown): service_check {
    return { id, status: "down", latency_ms: null, note: error instanceof Error ? error.message : "Check failed" };
}

async function check_web(now: number): Promise<service_check> {
    const { errors, response_time } = await get_system_health(now);
    const latency_ms = response_time.average_ms;
    if (errors.last_hour > 0) {
        return { id: "web", status: "degraded", latency_ms, note: `${errors.last_hour} server errors in the last hour` };
    }
    if (response_time.status === "attention") {
        return { id: "web", status: "degraded", latency_ms, note: `Slowest pages take over ${slow_response_ms} ms` };
    }
    return { id: "web", status: "operational", latency_ms, note: "Serving pages normally" };
}

async function check_database(): Promise<service_check> {
    try {
        const { value, ms } = await timed(async () => {
            const [row] = await db().query<{ count: number; size_bytes: number; connections: number }>(
                `select (select count(*) from users) + (select count(*) from advisories) + (select count(*) from system_activity) as count,
                        pg_database_size(current_database()) as size_bytes,
                        (select count(*) from pg_stat_activity where datname = current_database()) as connections`,
            );
            return row;
        });
        const connections = Number(value.connections);
        return from_probe(
            "database",
            ms,
            `${Number(value.count)} records readable · ${format_backup_size(Number(value.size_bytes))} · ${connections} connection${connections === 1 ? "" : "s"}`,
        );
    } catch (error) {
        return failed("database", error);
    }
}

// SMS goes out with each published advisory. The latest send failing means the gateway is down;
// an older failure in the last 24 hours means it is unreliable.
async function check_sms(now: number): Promise<service_check> {
    const sends = (await list_advisories())
        .filter((item) => item.status === "published")
        .map((item) => ({ at: item.last_sent_at ?? item.published_at ?? 0, sms: channel_deliveries(item, now).find((d) => d.channel === "sms") }))
        .filter((send) => send.sms && send.at > now - day)
        .sort((a, b) => b.at - a.at);

    if (sends.length === 0) return { id: "sms", status: "operational", latency_ms: null, note: "No messages sent in the last 24 hours" };
    if (sends[0].sms!.state === "failed") return { id: "sms", status: "down", latency_ms: null, note: "The latest advisory's SMS blast failed" };

    const failures = sends.filter((send) => send.sms!.state === "failed").length;
    if (failures > 0) {
        return { id: "sms", status: "degraded", latency_ms: null, note: `${failures} of ${sends.length} SMS blasts failed in the last 24 hours` };
    }
    const sending = sends.filter((send) => send.sms!.state === "sending").length;
    return {
        id: "sms",
        status: "operational",
        latency_ms: null,
        note: sending > 0 ? `${sending} blast${sending === 1 ? "" : "s"} sending now` : `${sends.length} blasts delivered in the last 24 hours`,
    };
}

async function check_auth(): Promise<service_check> {
    try {
        const { value, ms } = await timed(async () => {
            const token = await sign_session({ user_id: "health_check", role: "it_staff", expires_at: Date.now() + 60_000 });
            return verify_session(token);
        });
        if (!value) return { id: "auth", status: "down", latency_ms: null, note: "Session tokens don't verify" };
        return from_probe("auth", ms, "Sessions sign and verify");
    } catch (error) {
        return failed("auth", error);
    }
}

async function check_weather(now: number): Promise<service_check> {
    try {
        const { value, ms } = await timed(() => get_live_weather(now));
        const { live, status } = value;
        if (!live) return { id: "weather", status: "down", latency_ms: null, note: status.last_error ?? "No readings saved yet" };
        if (live.stale) return { id: "weather", status: "degraded", latency_ms: null, note: `Readings are over an hour old${status.last_error ? ` · ${status.last_error}` : ""}` };
        if (status.last_error) return { id: "weather", status: "degraded", latency_ms: ms, note: `Last fetch failed: ${status.last_error}` };
        return from_probe("weather", ms, `${live.stations.length} points reporting`);
    } catch (error) {
        return failed("weather", error);
    }
}

// Down when backup storage isn't set up, degraded when the last backup failed or the daily one is overdue.
async function check_backups(now: number): Promise<service_check> {
    try {
        const status = await get_backup_status(now);
        if (status.storage_error) return { id: "backups", status: "down", latency_ms: null, note: status.storage_error };
        if (status.health === "failing") return { id: "backups", status: "degraded", latency_ms: null, note: `Last backup failed: ${status.last_run?.error ?? "unknown error"}` };
        if (status.health === "none") return { id: "backups", status: "degraded", latency_ms: null, note: "No backups yet" };
        if (status.health === "overdue") return { id: "backups", status: "degraded", latency_ms: null, note: "The daily backup is overdue" };
        return { id: "backups", status: "operational", latency_ms: null, note: `Last backup ${new Date(status.last_backup_at!).toISOString().slice(0, 16).replace("T", " ")} UTC · ${status.storage}` };
    } catch (error) {
        return failed("backups", error);
    }
}

// Runs every check once and saves the results for the uptime figures. If the database is down the
// results can't be saved; the page still shows them.
export async function run_service_checks(now = Date.now()): Promise<service_check[]> {
    const checks = [
        await check_web(now).catch((error: unknown) => failed("web", error)),
        await check_database(),
        await check_sms(now).catch((error: unknown) => failed("sms", error)),
        await check_auth(),
        await check_weather(now),
        await check_backups(now),
    ];
    try {
        for (const check of checks) {
            await db().query("insert into service_checks (at, service, status, latency_ms, note) values ($1, $2, $3, $4, $5)", [
                to_timestamp(now),
                check.id,
                check.status,
                check.latency_ms === null ? null : Math.round(check.latency_ms),
                check.note.slice(0, 500),
            ]);
        }
    } catch {
        // The database check above already reports this.
    }
    return checks;
}

export type monitoring_overview = {
    checked_at: number;
    services: (service_check & { uptime_pct: number })[];
    availability_pct: number; // average uptime across services over the last 30 days
    healthy: number;
    average_latency_ms: number | null;
    warnings: number; // degraded or down
    down: service_check[];
    degraded: service_check[];
};

// Uptime: share of the saved checks in the last 30 days where the service was not down.
export async function summarize_checks(checks: service_check[], checked_at: number): Promise<monitoring_overview> {
    let counts = new Map<string, { total: number; up: number }>();
    try {
        const rows = await db().query<{ service: string; total: number; up: number }>(
            `select service, count(*)::int as total, count(*) filter (where status <> 'down')::int as up
             from service_checks where at > $1 and at <= $2 group by service`,
            [to_timestamp(checked_at - 30 * day), to_timestamp(checked_at)],
        );
        counts = new Map(rows.map((row) => [row.service, { total: Number(row.total), up: Number(row.up) }]));
    } catch {
        // Without the database there is no history; the current checks still show.
    }
    const uptime = (id: service_id) => {
        const count = counts.get(id);
        return count && count.total > 0 ? (count.up / count.total) * 100 : 100;
    };
    const services = checks.map((check) => ({ ...check, uptime_pct: uptime(check.id) }));
    const latencies = checks.map((check) => check.latency_ms).filter((ms): ms is number => ms !== null);

    return {
        checked_at,
        services,
        availability_pct: services.reduce((sum, service) => sum + service.uptime_pct, 0) / services.length,
        healthy: checks.filter((check) => check.status === "operational").length,
        average_latency_ms: latencies.length ? Math.round(latencies.reduce((sum, ms) => sum + ms, 0) / latencies.length) : null,
        warnings: checks.filter((check) => check.status !== "operational").length,
        down: checks.filter((check) => check.status === "down"),
        degraded: checks.filter((check) => check.status === "degraded"),
    };
}

export async function get_monitoring_overview(now = Date.now()): Promise<monitoring_overview> {
    return summarize_checks(await run_service_checks(now), now);
}

// "99.97%", "100%"
export function format_pct(value: number): string {
    return value >= 100 ? "100%" : `${(Math.floor(value * 100) / 100).toFixed(2)}%`;
}

