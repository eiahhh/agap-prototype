// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { list_advisories, record_failed_channels, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { record_response, record_server_error, reset_system_health } from "@/lib/it/system_health";
import {
    format_pct,
    get_monitoring_overview,
    reset_service_checks,
    run_service_checks,
    summarize_checks,
    type service_id } from "@/lib/it/service_checks";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;
const hour = 60 * minute;

async function published(): Promise<advisory[]> {
    return (await list_advisories())
        .filter((item) => item.status === "published")
        .sort((a, b) => (b.last_sent_at ?? b.published_at ?? 0) - (a.last_sent_at ?? a.published_at ?? 0));
}

async function status_of(id: service_id) {
    return (await run_service_checks(now)).find((check) => check.id === id)!;
}

beforeEach(async () => {
    reset_system_health(now - 3 * hour);
    await reset_advisories(now);
    reset_service_checks();
});

describe("service checks", () => {
    it("checks the web server, database, SMS, authentication and weather feed", async () => {
        const checks = await run_service_checks(now);

        expect(checks.map((check) => check.id)).toEqual(["web", "database", "sms", "auth", "weather"]);
        expect(checks.every((check) => check.status === "operational")).toBe(true);
    });

    it("marks the web server degraded after a server error in the last hour", async () => {
        record_server_error({ path: "/dashboard", message: "boom" }, now - 5 * minute);

        const web = await status_of("web");
        expect(web.status).toBe("degraded");
        expect(web.note).toBe("1 server errors in the last hour");
    });

    it("marks the web server degraded when pages are slow, and reports its average latency", async () => {
        for (let i = 0; i < 10; i += 1) record_response(1_500, now - minute);

        const web = await status_of("web");
        expect(web.status).toBe("degraded");
        expect(web.latency_ms).toBe(1_500);
    });

    it("times the database and authentication probes", async () => {
        const [database, auth] = [await status_of("database"), await status_of("auth")];

        expect(database.latency_ms).toBeGreaterThanOrEqual(0);
        expect(database.note).toMatch(/records readable$/);
        expect(auth.note).toBe("Sessions sign and verify");
    });

    it("marks SMS down when the latest blast failed", async () => {
        await record_failed_channels((await published())[0].id, ["sms"]);

        const sms = await status_of("sms");
        expect(sms.status).toBe("down");
        expect(sms.note).toBe("The latest advisory's SMS blast failed");
    });

    it("marks SMS degraded when an older blast failed", async () => {
        const sends = (await published()).filter((item) => (item.last_sent_at ?? item.published_at ?? 0) > now - 24 * hour);
        expect(sends.length).toBeGreaterThan(1);
        await record_failed_channels(sends[1].id, ["sms"]);

        const sms = await status_of("sms");
        expect(sms.status).toBe("degraded");
        expect(sms.note).toMatch(/^1 of \d+ SMS blasts failed in the last 24 hours$/);
    });

    it("ignores other channels failing", async () => {
        await record_failed_channels((await published())[0].id, ["facebook"]);

        expect((await status_of("sms")).status).toBe("operational");
    });
});

describe("monitoring overview", () => {
    it("counts healthy services and warnings", async () => {
        await record_failed_channels((await published())[0].id, ["sms"]);
        record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        const overview = await get_monitoring_overview(now);

        expect(overview.healthy).toBe(3);
        expect(overview.warnings).toBe(2);
        expect(overview.down.map((check) => check.id)).toEqual(["sms"]);
        expect(overview.degraded.map((check) => check.id)).toEqual(["web"]);
    });

    it("works out uptime from every check since the server started", async () => {
        await run_service_checks(now - 3 * minute);
        await run_service_checks(now - 2 * minute);
        await run_service_checks(now - minute);
        await record_failed_channels((await published())[0].id, ["sms"]);
        const checks = await run_service_checks(now);

        const overview = summarize_checks(checks, now);
        const sms = overview.services.find((service) => service.id === "sms")!;
        expect(sms.uptime_pct).toBe(75);
        expect(overview.services.find((service) => service.id === "web")!.uptime_pct).toBe(100);
        expect(overview.availability_pct).toBe(95);
    });

    it.each([
        [100, "100%"],
        [99.976, "99.97%"],
        [75, "75.00%"],
    ])("formats %d as %s", (value, text) => {
        expect(format_pct(value)).toBe(text);
    });
});
