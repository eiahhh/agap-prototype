// Weather types and risk rules. Live readings come from lib/weather/store.ts (Open-Meteo, saved in Postgres).

export type rainfall_warning = "none" | "yellow" | "orange" | "red";
export type risk_level = "low" | "moderate" | "high" | "critical";

export type weather_reading = {
    temperature_c: number;
    heat_index_c: number;
    humidity_pct: number;
    rainfall_mm_per_hr: number;
    wind_kph: number;
    condition: string;
};

export type forecast_hour = {
    hour_offset: number; // hours from the reading time
    condition: string;
    temperature_c: number;
    rain_chance_pct: number;
};

export type barangay_flood_risk = {
    barangay: string;
    risk: risk_level;
    note: string;
};

export type weather_snapshot = {
    location: string;
    observed_at: number;
    current: weather_reading;
    rainfall_warning: rainfall_warning;
    wind_signal: number; // PAGASA Tropical Cyclone Wind Signal, 0 = none, 1-5
    forecast: forecast_hour[];
    barangays: barangay_flood_risk[];
};

export const risk_labels: Record<risk_level, string> = {
    low: "Low",
    moderate: "Moderate",
    high: "High",
    critical: "Critical",
};

export const rainfall_warning_labels: Record<rainfall_warning, string> = {
    none: "No rainfall warning",
    yellow: "Yellow rainfall warning",
    orange: "Orange rainfall warning",
    red: "Red rainfall warning",
};

// Overall risk for the city, from the most severe of the current hazards.
// Thresholds follow PAGASA rainfall warnings (7.5 / 15 / 30 mm per hour),
// wind signals, and the heat index danger bands (42 / 52 °C).
export function assess_risk(input: {
    rainfall_mm_per_hr: number;
    wind_signal: number;
    heat_index_c: number;
    rainfall_warning: rainfall_warning;
}): risk_level {
    const levels: risk_level[] = [
        rain_risk(input.rainfall_mm_per_hr),
        warning_risk(input.rainfall_warning),
        wind_risk(input.wind_signal),
        heat_risk(input.heat_index_c),
    ];
    return levels.reduce((worst, level) => (risk_rank[level] > risk_rank[worst] ? level : worst), "low");
}

const risk_rank: Record<risk_level, number> = { low: 0, moderate: 1, high: 2, critical: 3 };

function rain_risk(mm_per_hr: number): risk_level {
    if (mm_per_hr >= 30) return "critical";
    if (mm_per_hr >= 15) return "high";
    if (mm_per_hr >= 7.5) return "moderate";
    return "low";
}

function warning_risk(warning: rainfall_warning): risk_level {
    return ({ none: "low", yellow: "moderate", orange: "high", red: "critical" } as const)[warning];
}

function wind_risk(signal: number): risk_level {
    if (signal >= 3) return "critical";
    if (signal === 2) return "high";
    if (signal === 1) return "moderate";
    return "low";
}

function heat_risk(heat_index_c: number): risk_level {
    if (heat_index_c >= 52) return "critical";
    if (heat_index_c >= 42) return "high";
    if (heat_index_c >= 33) return "moderate";
    return "low";
}

export type station_status = "normal" | "alert" | "critical";

export const station_status_labels: Record<station_status, string> = {
    normal: "Normal",
    alert: "Alert",
    critical: "Critical",
};

export type station_reading = {
    station: string;
    barangay: string;
    rainfall_mm_per_hr: number;
    rainfall_last_24h_mm: number;
    water_level_m: number | null; // null when the station has no river gauge
    alert_level_m: number | null;
};

// Critical once the river is at or above its alert level or rain is torrential,
// alert when it is within 0.5 m of the alert level or rain is heavy.
export function station_status(reading: station_reading): station_status {
    const { water_level_m, alert_level_m, rainfall_mm_per_hr } = reading;
    const has_gauge = water_level_m !== null && alert_level_m !== null;
    if ((has_gauge && water_level_m >= alert_level_m) || rainfall_mm_per_hr >= 30) return "critical";
    if ((has_gauge && water_level_m >= alert_level_m - 0.5) || rainfall_mm_per_hr >= 15) return "alert";
    return "normal";
}

export type outlook_hour = {
    hour_offset: number;
    rainfall_mm_per_hr: number;
    rain_chance_pct: number;
    temperature_c: number;
    wind_kph: number;
};

export function snapshot_risk(snapshot: weather_snapshot): risk_level {
    return assess_risk({
        rainfall_mm_per_hr: snapshot.current.rainfall_mm_per_hr,
        wind_signal: snapshot.wind_signal,
        heat_index_c: snapshot.current.heat_index_c,
        rainfall_warning: snapshot.rainfall_warning,
    });
}
