// Turns Open-Meteo readings for the Dasmariñas points into what the pages show: the city snapshot,
// a row per point, the 24-hour outlook and one record per day.
//
// PAGASA has no public feed for rainfall warnings or wind signals, so both are estimated from the readings
// with PAGASA's own thresholds: rainfall warnings from the hourly rain rate, wind signals from wind speed.

import {
    assess_risk,
    type barangay_flood_risk,
    type forecast_hour,
    type outlook_hour,
    type risk_level,
    type station_reading,
    type weather_snapshot,
} from "@/lib/cdrrmo/weather";
import { manila_date, manila_day_start, signal_for_wind, warning_for_rainfall, type daily_weather } from "@/lib/cdrrmo/weather_history";
import type { point_data, point_hour } from "./open_meteo";

export const city_location = "Dasmariñas City, Cavite";

const hour_ms = 3_600_000;
const day_ms = 86_400_000;

// WMO weather codes, as Open-Meteo reports them.
export function condition_for_code(code: number | null): string {
    if (code === null) return "Unknown";
    if (code === 0) return "Clear";
    if (code <= 2) return "Partly cloudy";
    if (code === 3) return "Cloudy";
    if (code === 45 || code === 48) return "Fog";
    if (code >= 51 && code <= 57) return "Drizzle";
    if (code === 61 || code === 80) return "Light rain";
    if (code === 63 || code === 81) return "Rain";
    if (code === 65 || code === 82) return "Heavy rain";
    if (code === 66 || code === 67) return "Rain";
    if (code >= 95) return "Thunderstorm";
    return "Cloudy";
}

function round1(value: number): number {
    return Math.round(value * 10) / 10;
}

function max_of(values: readonly (number | null)[]): number {
    return values.reduce<number>((highest, value) => (value !== null && value > highest ? value : highest), 0);
}

// Hours that have ended by `now` and started after `since` (an hour is stamped at its end).
function hours_between(hours: readonly point_hour[], since: number, now: number): point_hour[] {
    return hours.filter((hour) => hour.time > since && hour.time <= now);
}

// The rain rate that counts for warnings: the last 15 minutes as an hourly rate, or the last full hour, whichever is higher.
function rain_now(data: point_data, now: number): number {
    const last_hour = hours_between(data.hours, now - hour_ms, now).at(-1)?.precipitation_mm ?? 0;
    return round1(Math.max(data.current.rainfall_mm_per_hr, last_hour));
}

function rain_last_24h(data: point_data, now: number): number {
    return round1(hours_between(data.hours, now - day_ms, now).reduce((sum, hour) => sum + (hour.precipitation_mm ?? 0), 0));
}

function rain_risk(mm_per_hr: number): risk_level {
    return assess_risk({ rainfall_mm_per_hr: mm_per_hr, wind_signal: 0, heat_index_c: 0, rainfall_warning: "none" });
}

export type built_weather = {
    snapshot: weather_snapshot;
    stations: station_reading[];
    outlook: outlook_hour[];
};

export function build_weather(points: readonly point_data[], now: number): built_weather {
    if (points.length === 0) throw new Error("No weather points to build from");
    const centre = points[0];
    const rates = points.map((data) => rain_now(data, now));
    const peak_rate = Math.max(...rates);
    const peak_wind = Math.max(...points.map((data) => data.current.wind_kph));

    const forecast: forecast_hour[] = centre.hours
        .filter((hour) => hour.time > now)
        .slice(0, 6)
        .map((hour, index) => ({
            hour_offset: index + 1,
            condition: condition_for_code(hour.weather_code),
            temperature_c: Math.round(hour.temperature_c ?? centre.current.temperature_c),
            rain_chance_pct: hour.rain_chance_pct ?? 0,
        }));

    const barangays: barangay_flood_risk[] = points.map((data, index) => ({
        barangay: data.point.barangay,
        risk: rain_risk(rates[index]),
        note: `${rates[index]} mm/hr now · ${rain_last_24h(data, now)} mm in 24 h`,
    }));

    const snapshot: weather_snapshot = {
        location: city_location,
        observed_at: Math.max(...points.map((data) => data.observed_at)),
        current: {
            temperature_c: Math.round(centre.current.temperature_c),
            heat_index_c: Math.round(centre.current.heat_index_c),
            humidity_pct: Math.round(centre.current.humidity_pct),
            rainfall_mm_per_hr: peak_rate,
            wind_kph: Math.round(peak_wind),
            condition: condition_for_code(centre.current.weather_code),
        },
        rainfall_warning: warning_for_rainfall(peak_rate),
        wind_signal: signal_for_wind(peak_wind),
        forecast,
        barangays,
    };

    const stations: station_reading[] = points.map((data, index) => ({
        station: data.point.name,
        barangay: data.point.barangay,
        rainfall_mm_per_hr: rates[index],
        rainfall_last_24h_mm: rain_last_24h(data, now),
        water_level_m: null, // Open-Meteo has no river gauges
        alert_level_m: null,
    }));

    // Next 24 hours, city-wide: the wettest point's rain, the centre's temperature, the strongest wind.
    const upcoming = centre.hours.filter((hour) => hour.time > now).slice(0, 24);
    const outlook: outlook_hour[] = upcoming.map((hour, index) => {
        const same_hour = points.map((data) => data.hours.find((candidate) => candidate.time === hour.time));
        return {
            hour_offset: index + 1,
            rainfall_mm_per_hr: round1(max_of(same_hour.map((entry) => entry?.precipitation_mm ?? null))),
            rain_chance_pct: max_of(same_hour.map((entry) => entry?.rain_chance_pct ?? null)),
            temperature_c: Math.round(hour.temperature_c ?? centre.current.temperature_c),
            wind_kph: Math.round(max_of(same_hour.map((entry) => entry?.wind_kph ?? null))),
        };
    });

    return { snapshot, stations, outlook };
}

export type built_day = daily_weather & { complete: boolean };

// One record per Manila day from the hours that have already happened. Each figure is the worst
// across the points: the wettest barangay's total, the highest rate, heat index and wind.
// Only full days and today are kept: the first day of an answer usually has just its last hour or so.
export function build_days(points: readonly point_data[], now: number): built_day[] {
    const by_date = new Map<string, { totals: number[]; peak: number; heat: number; wind: number; hours: number }>();
    points.forEach((data, point_index) => {
        for (const hour of data.hours) {
            if (hour.time > now) continue;
            // Stamped at the hour's end, so the hour itself started an hour earlier.
            const date = manila_date(hour.time - hour_ms);
            const day = by_date.get(date) ?? { totals: points.map(() => 0), peak: 0, heat: 0, wind: 0, hours: 0 };
            day.totals[point_index] += hour.precipitation_mm ?? 0;
            day.peak = Math.max(day.peak, hour.precipitation_mm ?? 0);
            day.heat = Math.max(day.heat, hour.heat_index_c ?? 0);
            day.wind = Math.max(day.wind, hour.wind_kph ?? 0);
            if (point_index === 0) day.hours += 1;
            by_date.set(date, day);
        }
    });

    const today = manila_date(now);
    return [...by_date.entries()]
        .filter(([date, day]) => day.hours >= 24 || date === today)
        .map(([date, day]) => {
            const day_start = Date.parse(`${date}T00:00:00+08:00`);
            const peak = round1(day.peak);
            const heat_index = Math.round(day.heat);
            const wind = Math.round(day.wind);
            const rainfall_warning = warning_for_rainfall(peak);
            const wind_signal = signal_for_wind(wind);
            return {
                date,
                day_start,
                total_rainfall_mm: round1(Math.max(...day.totals)),
                peak_rainfall_mm_per_hr: peak,
                max_heat_index_c: heat_index,
                max_wind_kph: wind,
                wind_signal,
                rainfall_warning,
                risk: assess_risk({ rainfall_mm_per_hr: peak, wind_signal, heat_index_c: heat_index, rainfall_warning }),
                // A day counts once all 24 hours are in and it is over in Manila.
                complete: day.hours >= 24 && day_start + day_ms <= manila_day_start(now),
            };
        })
        .sort((first, second) => first.day_start - second.day_start);
}
