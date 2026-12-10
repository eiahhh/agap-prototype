import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Weather_unavailable, Weather_widgets } from "@/components/cdrrmo/weather_widgets";
import { snapshot_risk } from "@/lib/cdrrmo/weather";
import { db } from "@/lib/db/client";
import { run_service_checks } from "@/lib/it/service_checks";
import { build_days, build_weather } from "@/lib/weather/build";
import { fetch_open_meteo, city_points, parse_point, type point_data, type weather_source } from "@/lib/weather/open_meteo";
import {
    get_live_weather,
    get_weather_history,
    get_weather_status,
    refresh_interval_ms,
    refresh_weather,
    retry_after_failure_ms,
    use_weather_source,
} from "@/lib/weather/store";
import { failing_source, fixture_points, fixture_source } from "./helpers/weather_fixture";

const minute = 60_000;
const hour = 60 * minute;
const now = Date.UTC(2026, 11, 10, 2, 0); // 10:00 AM in Manila, Dec 10

// Starts from no weather at all, as on a fresh install.
async function clear_weather() {
    await db().query("truncate weather_readings, weather_days, weather_status");
}

function counting(source: weather_source): weather_source & { calls: number } {
    const wrapped = Object.assign(async (...args: Parameters<weather_source>) => {
        wrapped.calls += 1;
        return source(...args);
    }, { calls: 0 });
    return wrapped;
}

// A point's data with the current reading changed, for building scenarios.
function with_current(points: point_data[], changes: Partial<point_data["current"]>, index = 0): point_data[] {
    return points.map((data, point_index) => (point_index === index ? { ...data, current: { ...data.current, ...changes } } : data));
}

function quiet(points: point_data[]): point_data[] {
    return points.map((data) => ({
        ...data,
        current: { ...data.current, rainfall_mm_per_hr: 0, wind_kph: 10, heat_index_c: 28 },
        hours: data.hours.map((entry) => ({ ...entry, precipitation_mm: 0 })),
    }));
}

beforeEach(async () => {
    await clear_weather();
});

afterEach(async () => {
    cleanup();
    use_weather_source(fixture_source);
});

describe("live readings", () => {
    it("saves a reading for Dasmariñas and a record for each day", async () => {
        expect(await refresh_weather(now)).toBe("refreshed");

        const { live, status } = await get_live_weather(now);
        expect(live!.snapshot.location).toBe("Dasmariñas City, Cavite");
        expect(live!.stations.map((station) => station.station)).toEqual(city_points.map((point) => point.name));
        expect(live!.outlook).toHaveLength(24);
        expect(live!.stale).toBe(false);
        expect(status.last_error).toBeUndefined();

        const history = await get_weather_history(7, now);
        expect(history.map((entry) => entry.date)).toEqual([
            "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10",
        ]);
    });

    it("asks the source at most once per refresh interval", async () => {
        const source = counting(fixture_source);
        use_weather_source(source);

        await get_live_weather(now);
        await get_live_weather(now + minute);
        await get_live_weather(now + refresh_interval_ms - 1);
        expect(source.calls).toBe(1);

        await get_live_weather(now + refresh_interval_ms);
        expect(source.calls).toBe(2);
    });

    it("backfills a month on the first fetch and only the last two days after that", async () => {
        const past_days: number[] = [];
        use_weather_source(async (points, options) => {
            past_days.push(options.past_days);
            return fixture_points(points, options.now);
        });

        await refresh_weather(now);
        await refresh_weather(now + refresh_interval_ms);

        expect(past_days).toEqual([31, 2]);
    });

    it("doesn't rewrite a finished day", async () => {
        await refresh_weather(now);
        const before = (await get_weather_history(3, now)).find((entry) => entry.date === "2026-12-09")!;

        // A later answer claims yesterday was dry.
        use_weather_source(async (points, options) => quiet(fixture_points(points, options.now)));
        await refresh_weather(now + refresh_interval_ms);

        const after = (await get_weather_history(3, now)).find((entry) => entry.date === "2026-12-09")!;
        expect(after).toEqual(before);
    });

    it("keeps today's record up to date until the day is over", async () => {
        await refresh_weather(now);
        use_weather_source(async (points, options) => quiet(fixture_points(points, options.now)));
        await refresh_weather(now + refresh_interval_ms);

        const today = (await get_weather_history(1, now)).at(-1)!;
        expect(today.peak_rainfall_mm_per_hr).toBe(0);
    });

    it("drops raw readings after two days but keeps the day records", async () => {
        await refresh_weather(now);
        await refresh_weather(now + 3 * 24 * hour);

        const [{ count }] = await db().query<{ count: number }>("select count(*)::int as count from weather_readings");
        expect(count).toBe(1);
        expect((await get_weather_history(7, now)).length).toBe(7);
    });
});

describe("when the weather source fails", () => {
    it("says the weather is unavailable when nothing was ever saved", async () => {
        use_weather_source(failing_source("Open-Meteo answered 503"));

        const { live, status } = await get_live_weather(now);

        expect(live).toBeNull();
        expect(status.last_error).toBe("Open-Meteo answered 503");
        expect(await get_weather_history(30, now)).toEqual([]);

        render(<Weather_unavailable last_error={status.last_error} />);
        expect(screen.getByRole("status").textContent).toContain("Weather readings aren't available right now.");
        expect(screen.getByRole("status").textContent).toContain("(Open-Meteo answered 503)");
    });

    it("keeps showing the last reading and marks it out of date after an hour", async () => {
        await refresh_weather(now);
        use_weather_source(failing_source());

        const soon = await get_live_weather(now + refresh_interval_ms);
        expect(soon.live!.snapshot.observed_at).toBe(now);
        expect(soon.live!.stale).toBe(false);
        expect(soon.status.last_error).toBe("Couldn't reach Open-Meteo");

        const later = await get_live_weather(now + hour + minute);
        expect(later.live!.stale).toBe(true);

        render(<Weather_widgets snapshot={later.live!.snapshot} stale={later.live!.stale} />);
        expect(screen.getByRole("status").textContent).toMatch(/isn.t answering, so they may be out of date/);
    });

    it("tries again sooner after a failure, and clears the error once it works", async () => {
        const source = counting(failing_source());
        use_weather_source(source);

        await get_live_weather(now);
        await get_live_weather(now + retry_after_failure_ms - 1);
        expect(source.calls).toBe(1);

        use_weather_source(fixture_source);
        expect(await refresh_weather(now + retry_after_failure_ms)).toBe("refreshed");
        expect((await get_weather_status()).last_error).toBeUndefined();
    });

    it("never throws from a page, whatever the source does", async () => {
        use_weather_source(async () => {
            throw new TypeError("boom");
        });

        await expect(get_live_weather(now)).resolves.toMatchObject({ live: null, status: { last_error: "boom" } });
    });

    it("saves nothing from a broken answer", async () => {
        // Missing the current readings for one point.
        use_weather_source(async (points, options) =>
            fixture_points(points, options.now).map((data, index) => (index === 2 ? parse_point(data.point, { hourly: {} }) : data)),
        );

        expect(await refresh_weather(now)).toBe("failed");
        expect((await get_weather_status()).last_error).toBe("Open-Meteo is missing readings for Burol");
        const [{ count }] = await db().query<{ count: number }>("select count(*)::int as count from weather_days");
        expect(count).toBe(0);
    });

    it("shows the weather service as down, then degraded, on System Monitoring", async () => {
        use_weather_source(failing_source());
        let weather = (await run_service_checks(now)).find((check) => check.id === "weather")!;
        expect(weather).toMatchObject({ status: "down", note: "Couldn't reach Open-Meteo" });

        use_weather_source(fixture_source);
        await refresh_weather(now, { force: true });
        weather = (await run_service_checks(now)).find((check) => check.id === "weather")!;
        expect(weather.status).toBe("operational");

        use_weather_source(failing_source());
        weather = (await run_service_checks(now + 2 * hour)).find((check) => check.id === "weather")!;
        expect(weather.status).toBe("degraded");
        expect(weather.note).toMatch(/^Readings are over an hour old/);
    });
});

describe("fetch_open_meteo", () => {
    const ok_body = (count: number) => Array.from({ length: count }, (_, index) => ({
        current: { time: now / 1000, interval: 900, temperature_2m: 30, apparent_temperature: 35, relative_humidity_2m: 70, precipitation: 0.5, wind_speed_10m: 12, weather_code: 61 },
        hourly: {
            time: [now / 1000, now / 1000 + 3600],
            precipitation: [1, null],
            precipitation_probability: [50, 60],
            temperature_2m: [30, 29],
            apparent_temperature: [35, 33],
            wind_speed_10m: [12, null],
            weather_code: [61, 2],
        },
        index,
    }));
    const respond = (body: unknown, init: ResponseInit = {}) => vi.fn(async () => new Response(JSON.stringify(body), init)) as unknown as typeof fetch;

    it("reads every point, turning 15-minute rain into an hourly rate and gaps into nulls", async () => {
        const points = await fetch_open_meteo(city_points, { fetch_impl: respond(ok_body(city_points.length)) });

        expect(points).toHaveLength(city_points.length);
        expect(points[0].current.rainfall_mm_per_hr).toBe(2);
        expect(points[0].hours[1]).toMatchObject({ precipitation_mm: null, wind_kph: null, temperature_c: 29 });
    });

    it.each([
        ["an error status", respond({ reason: "down" }, { status: 503 }), "Open-Meteo answered 503"],
        ["a body that isn't JSON", (async () => new Response("<html>")) as unknown as typeof fetch, "Open-Meteo sent a response that isn't JSON"],
        ["too few locations", respond(ok_body(2)), "Open-Meteo sent 2 locations, expected 6"],
        ["an error message", respond(Array(6).fill({ error: true, reason: "Bad coordinates" })), "Open-Meteo error: Bad coordinates"],
        ["a network failure", (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch, "Couldn't reach Open-Meteo"],
        [
            "a timeout",
            (async () => { throw Object.assign(new Error("timed out"), { name: "TimeoutError" }); }) as unknown as typeof fetch,
            "Open-Meteo didn't answer within 8 s",
        ],
    ])("fails with a clear message on %s", async (_, fetch_impl, message) => {
        await expect(fetch_open_meteo(city_points, { fetch_impl })).rejects.toThrow(message);
    });

    it("fails when a reading is missing", async () => {
        const body = ok_body(6);
        delete (body[3].current as Record<string, unknown>).wind_speed_10m;

        await expect(fetch_open_meteo(city_points, { fetch_impl: respond(body) })).rejects.toThrow("Open-Meteo is missing wind_speed_10m for Paliparan");
    });

    it("fails when an hourly column is short", async () => {
        const body = ok_body(6);
        body[0].hourly.precipitation = [1];

        await expect(fetch_open_meteo(city_points, { fetch_impl: respond(body) })).rejects.toThrow("Open-Meteo is missing hourly precipitation for City Hall");
    });
});

describe("risk levels from live readings", () => {
    const base = () => quiet(fixture_points(city_points, now));

    it("is low on a calm day", async () => {
        const { snapshot } = build_weather(base(), now);

        expect(snapshot).toMatchObject({ rainfall_warning: "none", wind_signal: 0 });
        expect(snapshot_risk(snapshot)).toBe("low");
    });

    it.each([
        [8, "yellow", "moderate"],
        [16, "orange", "high"],
        [32, "red", "critical"],
    ] as const)("warns from the wettest barangay: %s mm/hr gives a %s warning and %s risk", (rate, warning, risk) => {
        const { snapshot, stations } = build_weather(with_current(base(), { rainfall_mm_per_hr: rate }, 4), now);

        expect(snapshot.rainfall_warning).toBe(warning);
        expect(snapshot_risk(snapshot)).toBe(risk);
        expect(stations[4].rainfall_mm_per_hr).toBe(rate);
        expect(snapshot.barangays[4].risk).toBe(risk);
        expect(snapshot.barangays[0].risk).toBe("low");
    });

    it.each([
        [45, 1, "moderate"],
        [70, 2, "high"],
        [100, 3, "critical"],
    ] as const)("estimates wind signal from %s km/h as signal %s, %s risk", (wind_kph, signal, risk) => {
        const { snapshot } = build_weather(with_current(base(), { wind_kph }, 1), now);

        expect(snapshot.wind_signal).toBe(signal);
        expect(snapshot_risk(snapshot)).toBe(risk);
    });

    it("rates dangerous heat from the city centre", async () => {
        const { snapshot } = build_weather(with_current(base(), { heat_index_c: 43 }), now);

        expect(snapshot_risk(snapshot)).toBe("high");
    });

    it("counts a last hour of heavy rain even if the last 15 minutes were dry", async () => {
        const points = base();
        const last_hour = points[0].hours.findLast((entry) => entry.time <= now)!;
        last_hour.precipitation_mm = 16;

        expect(build_weather(points, now).snapshot.rainfall_warning).toBe("orange");
    });

    it("rates each saved day from its worst hour across Dasmariñas, and counts gaps as no rain", async () => {
        const points = base();
        const day_hour = points[3].hours.find((entry) => entry.time === Date.parse("2026-12-08T15:00:00+08:00"))!;
        day_hour.precipitation_mm = 31;
        points[0].hours.find((entry) => entry.time === Date.parse("2026-12-08T16:00:00+08:00"))!.precipitation_mm = null;

        const day = build_days(points, now).find((entry) => entry.date === "2026-12-08")!;
        expect(day).toMatchObject({ peak_rainfall_mm_per_hr: 31, total_rainfall_mm: 31, rainfall_warning: "red", risk: "critical", complete: true });
        expect(build_days(points, now).at(-1)).toMatchObject({ date: "2026-12-10", complete: false });
    });

    it("leaves out a past day the answer only partly covers", async () => {
        // Open-Meteo stamps each hour at its end, so an answer starting at midnight has one hour of the day before.
        const points = base().map((data) => ({ ...data, hours: data.hours.filter((entry) => entry.time >= Date.parse("2026-12-08T00:00:00+08:00")) }));

        expect(build_days(points, now).map((entry) => entry.date)).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
    });
});
