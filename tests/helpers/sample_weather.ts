// Fixed weather for component tests: a rainy morning with river gauges, so every part of the widgets has
// something to show. Live data is tested through the fake Open-Meteo in weather_fixture.ts.

import type { outlook_hour, station_reading, weather_snapshot } from "@/lib/cdrrmo/weather";

export function sample_snapshot(now: number = Date.now()): weather_snapshot {
    return {
        location: "Dasmariñas City, Cavite",
        observed_at: now,
        current: {
            temperature_c: 26,
            heat_index_c: 29,
            humidity_pct: 88,
            rainfall_mm_per_hr: 9.2,
            wind_kph: 34,
            condition: "Moderate to heavy rain",
        },
        rainfall_warning: "yellow",
        wind_signal: 1,
        forecast: [
            { hour_offset: 1, condition: "Heavy rain", temperature_c: 25, rain_chance_pct: 90 },
            { hour_offset: 2, condition: "Heavy rain", temperature_c: 25, rain_chance_pct: 85 },
            { hour_offset: 3, condition: "Rain", temperature_c: 25, rain_chance_pct: 70 },
            { hour_offset: 4, condition: "Light rain", temperature_c: 26, rain_chance_pct: 55 },
            { hour_offset: 5, condition: "Cloudy", temperature_c: 26, rain_chance_pct: 40 },
            { hour_offset: 6, condition: "Cloudy", temperature_c: 27, rain_chance_pct: 30 },
        ],
        barangays: [
            { barangay: "Salitran II", risk: "high", note: "Low-lying, near Julian River" },
            { barangay: "Paliparan III", risk: "high", note: "Flash flood history" },
            { barangay: "Sampaloc IV", risk: "moderate", note: "Drainage overflow reported" },
            { barangay: "Burol Main", risk: "moderate", note: "Monitor creek level" },
            { barangay: "Langkaan II", risk: "low", note: "No reports" },
        ],
    };
}

export function sample_stations(): station_reading[] {
    return [
        { station: "Julian River Bridge", barangay: "Salitran II", rainfall_mm_per_hr: 12.4, rainfall_last_24h_mm: 86, water_level_m: 3.1, alert_level_m: 3.0 },
        { station: "Paliparan Creek", barangay: "Paliparan III", rainfall_mm_per_hr: 10.8, rainfall_last_24h_mm: 79, water_level_m: 2.2, alert_level_m: 2.5 },
        { station: "City Hall AWS", barangay: "Zone I (Poblacion)", rainfall_mm_per_hr: 9.2, rainfall_last_24h_mm: 64, water_level_m: null, alert_level_m: null },
        { station: "Sampaloc Drainage Outfall", barangay: "Sampaloc IV", rainfall_mm_per_hr: 8.1, rainfall_last_24h_mm: 58, water_level_m: 1.4, alert_level_m: 1.8 },
        { station: "Langkaan Industrial AWS", barangay: "Langkaan II", rainfall_mm_per_hr: 5.6, rainfall_last_24h_mm: 41, water_level_m: null, alert_level_m: null },
    ];
}

export function sample_outlook(hours = 24): outlook_hour[] {
    const rain_curve = [11, 13, 10, 8, 6, 4, 3, 2, 2, 1, 1, 2, 3, 5, 7, 9, 8, 6, 4, 3, 2, 2, 1, 1];
    return Array.from({ length: hours }, (_, index) => {
        const rainfall = rain_curve[index % rain_curve.length];
        return {
            hour_offset: index + 1,
            rainfall_mm_per_hr: rainfall,
            rain_chance_pct: Math.min(95, 25 + rainfall * 6),
            temperature_c: 25 + Math.round((12 - rainfall) / 4),
            wind_kph: 18 + rainfall * 2,
        };
    });
}
