// Reads current and hourly weather for points around Dasmariñas from Open-Meteo (free, no API key).
// https://open-meteo.com/en/docs : model data on a grid, so each point is the nearest grid cell, not a physical gauge.

export type weather_point = {
    name: string;
    barangay: string;
    latitude: number;
    longitude: number;
};

// Points across Dasmariñas, north to south. Coordinates are approximate barangay centres.
// The first point is the city centre: it gives the city's temperature, humidity and conditions.
export const city_points: readonly weather_point[] = [
    { name: "City Hall", barangay: "Zone I (Poblacion)", latitude: 14.327, longitude: 120.937 },
    { name: "Salitran", barangay: "Salitran II", latitude: 14.342, longitude: 120.945 },
    { name: "Burol", barangay: "Burol Main", latitude: 14.32, longitude: 120.955 },
    { name: "Paliparan", barangay: "Paliparan III", latitude: 14.31, longitude: 120.985 },
    { name: "Sampaloc", barangay: "Sampaloc IV", latitude: 14.296, longitude: 120.955 },
    { name: "Langkaan", barangay: "Langkaan II", latitude: 14.29, longitude: 120.915 },
];

export type point_current = {
    temperature_c: number;
    heat_index_c: number; // Open-Meteo's apparent temperature (heat, humidity and wind)
    humidity_pct: number;
    rainfall_mm_per_hr: number;
    wind_kph: number;
    weather_code: number;
};

export type point_hour = {
    time: number; // epoch ms at the end of the hour the values cover
    precipitation_mm: number | null;
    rain_chance_pct: number | null;
    temperature_c: number | null;
    heat_index_c: number | null;
    wind_kph: number | null;
    weather_code: number | null;
};

export type point_data = {
    point: weather_point;
    observed_at: number;
    current: point_current;
    hours: point_hour[];
};

// Anything that can stand in for fetch: tests pass a fake.
// past_days: how many days back to include (more on the first fetch, to fill the history).
// now: the time the readings are wanted for. Open-Meteo always answers for the present; test sources use it.
export type weather_source = (points: readonly weather_point[], options: { past_days: number; now: number }) => Promise<point_data[]>;

export class weather_source_error extends Error {
    constructor(message: string) {
        super(message);
        this.name = "weather_source_error";
    }
}

const endpoint = "https://api.open-meteo.com/v1/forecast";
const hourly_fields = ["precipitation", "precipitation_probability", "temperature_2m", "apparent_temperature", "wind_speed_10m", "weather_code"];
const current_fields = ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "precipitation", "wind_speed_10m", "weather_code"];

export function open_meteo_url(points: readonly weather_point[], past_days = 7): string {
    const params = new URLSearchParams({
        latitude: points.map((point) => point.latitude).join(","),
        longitude: points.map((point) => point.longitude).join(","),
        current: current_fields.join(","),
        hourly: hourly_fields.join(","),
        past_days: String(past_days),
        forecast_days: "2",
        timezone: "Asia/Manila",
        timeformat: "unixtime",
        wind_speed_unit: "kmh",
    });
    return `${endpoint}?${params}`;
}

export async function fetch_open_meteo(
    points: readonly weather_point[],
    options: { fetch_impl?: typeof fetch; timeout_ms?: number; past_days?: number } = {},
): Promise<point_data[]> {
    const { fetch_impl = fetch, timeout_ms = 8_000, past_days = 7 } = options;
    let response: Response;
    try {
        response = await fetch_impl(open_meteo_url(points, past_days), { signal: AbortSignal.timeout(timeout_ms), cache: "no-store" });
    } catch (error) {
        const timed_out = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
        throw new weather_source_error(timed_out ? `Open-Meteo didn't answer within ${timeout_ms / 1000} s` : "Couldn't reach Open-Meteo");
    }
    if (!response.ok) throw new weather_source_error(`Open-Meteo answered ${response.status}`);

    let body: unknown;
    try {
        body = await response.json();
    } catch {
        throw new weather_source_error("Open-Meteo sent a response that isn't JSON");
    }
    // One point comes back as an object, several as an array in the same order.
    const items = Array.isArray(body) ? body : [body];
    if (items.length !== points.length) throw new weather_source_error(`Open-Meteo sent ${items.length} locations, expected ${points.length}`);
    return items.map((item, index) => parse_point(points[index], item));
}

type raw = Record<string, unknown>;

function is_record(value: unknown): value is raw {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function number_or_null(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function required_number(source: raw, key: string, where: string): number {
    const value = number_or_null(source[key]);
    if (value === null) throw new weather_source_error(`Open-Meteo is missing ${key} for ${where}`);
    return value;
}

export function parse_point(point: weather_point, item: unknown): point_data {
    if (!is_record(item)) throw new weather_source_error(`Open-Meteo sent no data for ${point.name}`);
    if (typeof item.error === "boolean" && item.error) {
        throw new weather_source_error(`Open-Meteo error: ${typeof item.reason === "string" ? item.reason : "unknown"}`);
    }
    const { current, hourly } = item;
    if (!is_record(current) || !is_record(hourly)) throw new weather_source_error(`Open-Meteo is missing readings for ${point.name}`);

    const interval_s = number_or_null(current.interval) ?? 900;
    const precipitation = required_number(current, "precipitation", point.name);
    const parsed_current: point_current = {
        temperature_c: required_number(current, "temperature_2m", point.name),
        heat_index_c: required_number(current, "apparent_temperature", point.name),
        humidity_pct: required_number(current, "relative_humidity_2m", point.name),
        // Rain in the last interval (usually 15 min), as an hourly rate.
        rainfall_mm_per_hr: round1((precipitation * 3600) / interval_s),
        wind_kph: required_number(current, "wind_speed_10m", point.name),
        weather_code: required_number(current, "weather_code", point.name),
    };

    const times = hourly.time;
    if (!Array.isArray(times) || times.length === 0) throw new weather_source_error(`Open-Meteo is missing hourly times for ${point.name}`);
    const column = (key: string): unknown[] => {
        const values = hourly[key];
        if (!Array.isArray(values) || values.length !== times.length) throw new weather_source_error(`Open-Meteo is missing hourly ${key} for ${point.name}`);
        return values;
    };
    const [rain, chance, temperature, apparent, wind, code] = hourly_fields.map(column);

    const hours: point_hour[] = times.map((time, index) => ({
        // Open-Meteo stamps an hour's rain at the end of that hour.
        time: Number(time) * 1000,
        precipitation_mm: number_or_null(rain[index]),
        rain_chance_pct: number_or_null(chance[index]),
        temperature_c: number_or_null(temperature[index]),
        heat_index_c: number_or_null(apparent[index]),
        wind_kph: number_or_null(wind[index]),
        weather_code: number_or_null(code[index]),
    }));

    return { point, observed_at: required_number(current, "time", point.name) * 1000, current: parsed_current, hours };
}

function round1(value: number): number {
    return Math.round(value * 10) / 10;
}
