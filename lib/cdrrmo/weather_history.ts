// Day records and Manila dates. The records themselves are saved from live readings (lib/weather/store.ts).

import type { rainfall_warning, risk_level } from "./weather";

export type daily_weather = {
    date: string; // YYYY-MM-DD in Manila
    day_start: number; // 12:00 AM Manila, epoch ms
    total_rainfall_mm: number;
    peak_rainfall_mm_per_hr: number;
    max_heat_index_c: number;
    max_wind_kph: number;
    wind_signal: number;
    rainfall_warning: rainfall_warning;
    risk: risk_level;
};

const manila_offset_ms = 8 * 3_600_000;

// "2026-11-26" for any time on that day in Manila.
export function manila_date(timestamp: number): string {
    return new Date(timestamp + manila_offset_ms).toISOString().slice(0, 10);
}

export function manila_day_start(timestamp: number): number {
    return Date.parse(`${manila_date(timestamp)}T00:00:00+08:00`);
}

export function warning_for_rainfall(peak_mm_per_hr: number): rainfall_warning {
    if (peak_mm_per_hr >= 30) return "red";
    if (peak_mm_per_hr >= 15) return "orange";
    if (peak_mm_per_hr >= 7.5) return "yellow";
    return "none";
}

// PAGASA Tropical Cyclone Wind Signal bands for the wind expected (km/h).
export function signal_for_wind(max_wind_kph: number): number {
    if (max_wind_kph >= 185) return 5;
    if (max_wind_kph >= 118) return 4;
    if (max_wind_kph >= 89) return 3;
    if (max_wind_kph >= 62) return 2;
    if (max_wind_kph >= 39) return 1;
    return 0;
}
