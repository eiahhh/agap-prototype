// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { GET as refresh } from "@/app/api/weather/refresh/route";
import { db, to_timestamp } from "@/lib/db/client";
import { get_weather_status, use_weather_source } from "@/lib/weather/store";
import { weather_source_error } from "@/lib/weather/open_meteo";

const secret = "test-cron-secret-0123456789";
const call = (authorization?: string) =>
    refresh(new Request("http://localhost:3000/api/weather/refresh", { headers: authorization ? { authorization } : {} }));

// As if the last fetch was `minutes` ago.
async function last_fetch(minutes: number) {
    await db().query("update weather_status set last_attempt_at = $1, last_success_at = $1", [to_timestamp(Date.now() - minutes * 60_000)]);
}

beforeEach(() => {
    vi.stubEnv("CRON_SECRET", secret);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("the weather schedule", () => {
    it("runs every 15 minutes, so readings are at most 30 minutes apart even with the Hobby plan's delay", () => {
        const config = JSON.parse(readFileSync("vercel.json", "utf8"));
        expect(config.schedules["weather-refresh"]).toEqual({
            schedule: "*/15 * * * *",
            timezone: "Asia/Manila",
            path: "/api/weather/refresh",
            requestMethod: "GET",
        });
    });

    it("turns away calls without the right secret, without fetching", async () => {
        await last_fetch(20);
        const before = await get_weather_status();

        expect((await call()).status).toBe(401);
        expect((await call("Bearer wrong")).status).toBe(401);
        expect(await get_weather_status()).toEqual(before);
    });

    it("fetches new readings when the last ones are over 10 minutes old", async () => {
        await last_fetch(20);

        const response = await call(`Bearer ${secret}`);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "refreshed" });
        expect((await get_weather_status()).last_success_at).toBeGreaterThan(Date.now() - 60_000);
    });

    it("skips the fetch when a page already refreshed the weather in the last 10 minutes", async () => {
        await last_fetch(3);

        expect(await (await call(`Bearer ${secret}`)).json()).toEqual({ status: "not_due" });
    });

    it("answers 502 and records the error when Open-Meteo fails", async () => {
        await last_fetch(20);
        use_weather_source(async () => {
            throw new weather_source_error("Open-Meteo answered 503");
        });

        const response = await call(`Bearer ${secret}`);

        expect(response.status).toBe(502);
        expect(await response.json()).toEqual({ status: "failed" });
        expect((await get_weather_status()).last_error).toBe("Open-Meteo answered 503");
    });
});
