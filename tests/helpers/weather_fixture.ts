// Fake Open-Meteo answers for tests, so no test calls the real service.
//
// Every hour from 1 Oct 2026 on has fixed weather worked out from its date, so any test clock in that
// range sees the same history. Rainy days peak mid-afternoon; some are heavy enough for warnings.

import type { point_data, point_hour, weather_point, weather_source } from "@/lib/weather/open_meteo";
import { weather_source_error } from "@/lib/weather/open_meteo";

const hour_ms = 3_600_000;
const fixture_start = Date.parse("2026-10-01T00:00:00+08:00");

// Small seeded random number generator (mulberry32), seeded from a string.
function random_for(key: string): () => number {
    let seed = 0;
    for (const char of key) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) | 0;
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
    };
}

type day_shape = { peak_mm: number; heat_c: number; wind_kph: number };

function shape_for(date: string): day_shape {
    const random = random_for(date);
    const is_rainy = random() < 0.55;
    const peak_mm = is_rainy ? Math.round((1 + random() ** 2 * 34) * 10) / 10 : 0;
    const heat_c = Math.round(is_rainy ? 27 + random() * 5 : 31 + random() * 10);
    const wind_kph = Math.round(10 + random() * 25 + (peak_mm > 20 ? random() * 30 : 0));
    return { peak_mm, heat_c, wind_kph };
}

// The weather for the hour ending at `end` (epoch ms, on the hour).
export function fixture_hour(end: number, point_index = 0): point_hour {
    const start = end - hour_ms;
    const manila = new Date(start + 8 * hour_ms);
    const date = manila.toISOString().slice(0, 10);
    const hour_of_day = manila.getUTCHours();
    const { peak_mm, heat_c, wind_kph } = shape_for(date);
    // Rain builds to the day's peak at 2 PM and fades either side; the first point gets it all, others a little less.
    const rain_shape = Math.max(0, 1 - Math.abs(hour_of_day - 14) / 5);
    const point_scale = 1 - point_index * 0.05;
    const precipitation_mm = Math.round(peak_mm * rain_shape * point_scale * 10) / 10;
    const heat_shape = Math.max(0, 1 - Math.abs(hour_of_day - 13) / 8);
    return {
        time: end,
        precipitation_mm,
        rain_chance_pct: precipitation_mm > 0 ? 80 : 10,
        temperature_c: Math.round((24 + 7 * heat_shape) * 10) / 10,
        heat_index_c: Math.round((heat_c - 6 * (1 - heat_shape)) * 10) / 10,
        wind_kph: Math.round(wind_kph * (0.6 + 0.4 * rain_shape)),
        weather_code: precipitation_mm >= 7.5 ? 65 : precipitation_mm >= 2.5 ? 63 : precipitation_mm > 0 ? 61 : 2,
    };
}

export function fixture_points(points: readonly weather_point[], now: number): point_data[] {
    const last_end = Math.floor(now / hour_ms) * hour_ms + 48 * hour_ms;
    return points.map((point, point_index) => {
        const hours: point_hour[] = [];
        for (let end = fixture_start + hour_ms; end <= last_end; end += hour_ms) hours.push(fixture_hour(end, point_index));
        const current_hour = fixture_hour(Math.ceil(now / hour_ms) * hour_ms, point_index);
        return {
            point,
            observed_at: now,
            current: {
                temperature_c: current_hour.temperature_c!,
                heat_index_c: current_hour.heat_index_c!,
                humidity_pct: current_hour.precipitation_mm! > 0 ? 90 : 70,
                rainfall_mm_per_hr: current_hour.precipitation_mm!,
                wind_kph: current_hour.wind_kph!,
                weather_code: current_hour.weather_code!,
            },
            hours,
        };
    });
}

export const fixture_source: weather_source = async (points, { now }) => fixture_points(points, now);

// A source that always fails, like Open-Meteo being down.
export function failing_source(message = "Couldn't reach Open-Meteo"): weather_source {
    return async () => {
        throw new weather_source_error(message);
    };
}
