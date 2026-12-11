// Live Dasmariñas weather, kept in Postgres (supabase/migrations/0003_live_weather.sql).
//
// Pages call get_live_weather(). At most once every few minutes it asks Open-Meteo for fresh readings,
// saves them, and updates the record for each day. When Open-Meteo fails, the last saved reading is
// shown with how old it is; when nothing was ever saved, the pages say the weather is unavailable.

import { after } from "next/server";
import { db, to_ms, to_ms_or_undefined, to_timestamp } from "@/lib/db/client";
import type { outlook_hour, station_reading, weather_snapshot } from "@/lib/cdrrmo/weather";
import { manila_date, manila_day_start, type daily_weather } from "@/lib/cdrrmo/weather_history";
import { build_days, build_weather } from "./build";
import { fetch_open_meteo, city_points, type weather_source } from "./open_meteo";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

// How often Open-Meteo is asked. Its model updates every 15 minutes.
export const refresh_interval_ms = 10 * minute;
// After a failure, wait this long before trying again so a down source isn't hit on every page load.
export const retry_after_failure_ms = 2 * minute;
// Readings older than this are shown as out of date.
export const stale_after_ms = hour;
// Raw readings are kept this long; the day records are the long-term history.
const keep_readings_ms = 2 * day;
// The first fetch backfills a month of history (Open-Meteo's own records); later ones only need the last two days.
const backfill_days = 31;
const recent_days = 2;

const global_store = globalThis as typeof globalThis & { __agap_weather_source?: weather_source };

// Tests only: answer with fake readings instead of calling Open-Meteo.
export function use_weather_source(source: weather_source | undefined) {
    global_store.__agap_weather_source = source;
}

function source(): weather_source {
    return global_store.__agap_weather_source ?? ((points, { past_days }) => fetch_open_meteo(points, { past_days }));
}

export type weather_status = {
    last_attempt_at?: number;
    last_success_at?: number;
    last_error?: string;
};

export type live_weather = {
    snapshot: weather_snapshot;
    stations: station_reading[];
    outlook: outlook_hour[];
    fetched_at: number;
    stale: boolean; // the newest reading is over an hour old
};

export type weather_state = {
    live: live_weather | null; // null when no reading has ever been saved
    status: weather_status;
};

export async function get_weather_status(): Promise<weather_status> {
    const [row] = await db().query("select last_attempt_at, last_success_at, last_error from weather_status where id = 1");
    if (!row) return {};
    return {
        last_attempt_at: to_ms_or_undefined(row.last_attempt_at),
        last_success_at: to_ms_or_undefined(row.last_success_at),
        last_error: (row.last_error as string | null) ?? undefined,
    };
}

function due(status: weather_status, now: number): boolean {
    if (status.last_attempt_at === undefined) return true;
    const succeeded = status.last_success_at !== undefined && status.last_success_at >= status.last_attempt_at;
    return now - status.last_attempt_at >= (succeeded ? refresh_interval_ms : retry_after_failure_ms);
}

export type refresh_result = "refreshed" | "not_due" | "failed";

// Fetches and saves new readings if it's time. Never throws: a failure is recorded in weather_status.
export async function refresh_weather(now: number = Date.now(), options: { force?: boolean } = {}): Promise<refresh_result> {
    const status = await get_weather_status();
    if (!options.force && !due(status, now)) return "not_due";

    // Claim the attempt first, in one statement, so pages loading at the same moment don't all call
    // Open-Meteo: only the request that moves last_attempt_at from the value it read goes on.
    const claimed = await db().query(
        options.force
            ? `insert into weather_status (id, last_attempt_at) values (1, $1)
               on conflict (id) do update set last_attempt_at = excluded.last_attempt_at returning 1`
            : `insert into weather_status (id, last_attempt_at) values (1, $1)
               on conflict (id) do update set last_attempt_at = excluded.last_attempt_at
               where weather_status.last_attempt_at is not distinct from $2::timestamptz returning 1`,
        options.force ? [to_timestamp(now)] : [to_timestamp(now), status.last_attempt_at === undefined ? null : to_timestamp(status.last_attempt_at)],
    );
    if (claimed.length === 0) return "not_due";

    try {
        const [{ count }] = await db().query<{ count: number }>("select count(*)::int as count from weather_days");
        const points = await source()(city_points, { past_days: Number(count) === 0 ? backfill_days : recent_days, now });
        const built = build_weather(points, now);
        const days = build_days(points, now);
        await db().transaction(async (tx) => {
            // Never wait long on a lock or a slow statement: fail this refresh instead of hanging the request.
            await tx.query("set local lock_timeout = '5s'");
            await tx.query("set local statement_timeout = '20s'");
            await tx.query(
                "insert into weather_readings (fetched_at, observed_at, snapshot, stations, outlook) values ($1, $2, $3, $4, $5)",
                [to_timestamp(now), to_timestamp(built.snapshot.observed_at), JSON.stringify(built.snapshot), JSON.stringify(built.stations), JSON.stringify(built.outlook)],
            );
            await tx.query("delete from weather_readings where fetched_at < $1", [to_timestamp(now - keep_readings_ms)]);
            for (const entry of days) {
                // A finished day is final: later fetches don't rewrite it.
                await tx.query(
                    `insert into weather_days (date, total_rainfall_mm, peak_rainfall_mm_per_hr, max_heat_index_c, max_wind_kph,
                         wind_signal, rainfall_warning, risk, complete, updated_at)
                     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                     on conflict (date) do update set
                         total_rainfall_mm = excluded.total_rainfall_mm, peak_rainfall_mm_per_hr = excluded.peak_rainfall_mm_per_hr,
                         max_heat_index_c = excluded.max_heat_index_c, max_wind_kph = excluded.max_wind_kph,
                         wind_signal = excluded.wind_signal, rainfall_warning = excluded.rainfall_warning, risk = excluded.risk,
                         complete = excluded.complete, updated_at = excluded.updated_at
                     where not weather_days.complete`,
                    [entry.date, entry.total_rainfall_mm, entry.peak_rainfall_mm_per_hr, entry.max_heat_index_c, entry.max_wind_kph,
                        entry.wind_signal, entry.rainfall_warning, entry.risk, entry.complete, to_timestamp(now)],
                );
            }
            await tx.query("update weather_status set last_success_at = $1, last_error = null where id = 1", [to_timestamp(now)]);
        });
        return "refreshed";
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        await db().query("update weather_status set last_error = $1 where id = 1", [message.slice(0, 500)]);
        return "failed";
    }
}

export async function latest_reading(now: number = Date.now()): Promise<live_weather | null> {
    const [row] = await db().query("select fetched_at, snapshot, stations, outlook from weather_readings order by fetched_at desc limit 1");
    if (!row) return null;
    const snapshot = parse_json(row.snapshot) as weather_snapshot;
    return {
        snapshot,
        stations: parse_json(row.stations) as station_reading[],
        outlook: parse_json(row.outlook) as outlook_hour[],
        fetched_at: to_ms(row.fetched_at),
        stale: now - snapshot.observed_at > stale_after_ms,
    };
}

// What every page with weather on it calls.
// Pages don't wait on Open-Meteo: with a saved reading on hand they show it and refresh after the
// response is sent (next/server after()); the scheduled job does the regular refresh. Outside a request
// (tests, scripts) after() throws, so it refreshes first as before.
export async function get_live_weather(now: number = Date.now()): Promise<weather_state> {
    if (await latest_reading(now)) {
        try {
            after(() => with_time_limit(refresh_weather(now), 30_000));
        } catch {
            await refresh_weather(now);
        }
    } else {
        await refresh_weather(now);
    }
    const [live, status] = await Promise.all([latest_reading(now), get_weather_status()]);
    return { live, status };
}

// Saved day records for the last `days` days (today included), oldest first. Days with no record are left out.
export async function get_weather_history(days: number, now: number = Date.now()): Promise<daily_weather[]> {
    const first = manila_day_start(now) - (days - 1) * day;
    const rows = await db().query(
        `select date::text as date, total_rainfall_mm, peak_rainfall_mm_per_hr, max_heat_index_c, max_wind_kph,
                wind_signal, rainfall_warning, risk
         from weather_days where date >= $1::date and date <= $2::date order by date`,
        [manila_date(first), manila_date(now)],
    );
    return rows.map((row) => {
        const date = String(row.date);
        return {
            date,
            day_start: Date.parse(`${date}T00:00:00+08:00`),
            total_rainfall_mm: Number(row.total_rainfall_mm),
            peak_rainfall_mm_per_hr: Number(row.peak_rainfall_mm_per_hr),
            max_heat_index_c: Number(row.max_heat_index_c),
            max_wind_kph: Number(row.max_wind_kph),
            wind_signal: Number(row.wind_signal),
            rainfall_warning: row.rainfall_warning as daily_weather["rainfall_warning"],
            risk: row.risk as daily_weather["risk"],
        };
    });
}

function parse_json(value: unknown): unknown {
    return typeof value === "string" ? JSON.parse(value) : value;
}

// Every saved day, for the records page: notices can be older than any history window.
export async function weather_lookup_for_records(now: number = Date.now()): Promise<weather_lookup> {
    return lookup_from(await get_weather_history(3650, now));
}

// Looks up the saved record for the Manila day a time falls on.
export type weather_lookup = (timestamp: number) => daily_weather | null;

export function lookup_from(history: readonly daily_weather[]): weather_lookup {
    const by_date = new Map(history.map((entry) => [entry.date, entry]));
    return (timestamp) => by_date.get(manila_date(timestamp)) ?? null;
}

// A background refresh gives up after `ms` so it can't keep the function running.
function with_time_limit(task: Promise<unknown>, ms: number): Promise<void> {
    return Promise.race([task.then(() => undefined), new Promise<void>((resolve) => setTimeout(resolve, ms))]);
}
