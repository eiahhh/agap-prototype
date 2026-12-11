import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Health_cards } from "@/components/it/health_cards";
import { record_activity } from "@/lib/admin/system_activity";
import { get_it_overview } from "@/lib/it/overview";
import {
    format_duration,
    get_system_health,
    record_response,
    prune_health,
    record_server_error } from "@/lib/it/system_health";
import { db, to_timestamp } from "@/lib/db/client";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;
const hour = 60 * minute;

function card_value(label: string): string {
    const term = screen.getByText(label, { selector: "dt" });
    return term.nextElementSibling!.textContent!;
}

// A saved web and database check at `at`, as System Monitoring would save it.
async function record_checks(at: number, status: "operational" | "down") {
    for (const service of ["web", "database"]) {
        await db().query("insert into service_checks (at, service, status, note) values ($1, $2, $3, 'test')", [to_timestamp(at), service, status]);
    }
}

beforeEach(async () => {
    await record_checks(now - (2 * hour + 15 * minute), "operational");
    await record_checks(now - minute, "operational");
});

afterEach(async () => {
    cleanup();
});

describe("system health: store", () => {
    it("measures uptime from the saved health checks", async () => {
        expect((await get_system_health(now)).uptime).toEqual({ started_at: now - (2 * hour + 15 * minute), uptime_ms: 2 * hour + 15 * minute });
    });

    it("starts uptime again after an outage", async () => {
        await record_checks(now - hour, "down");
        await record_checks(now - 40 * minute, "operational");

        expect((await get_system_health(now)).uptime.uptime_ms).toBe(40 * minute);
    });

    it("has no uptime before the first check", async () => {
        await db().query("delete from service_checks");

        expect((await get_system_health(now)).uptime).toEqual({ started_at: null, uptime_ms: 0 });
    });

    it("keeps its numbers in the database, so every server instance sees them", async () => {
        await record_response(250, now - minute);
        await record_server_error({ path: "/dashboard", message: "boom", digest: "abc" }, now - minute);

        const [samples] = await db().query<{ count: number }>("select count(*)::int as count from request_samples");
        const [error] = await db().query("select path, message, digest from server_errors");
        expect(samples.count).toBe(1);
        expect(error).toEqual({ path: "/dashboard", message: "boom", digest: "abc" });
    });

    it("drops samples and errors after a week", async () => {
        await record_response(100, now - 8 * 24 * hour);
        await record_server_error({ path: "/old", message: "boom" }, now - 8 * 24 * hour);
        await record_response(100, now - minute);

        await prune_health(now);

        const [{ count }] = await db().query<{ count: number }>("select (select count(*) from request_samples) + (select count(*) from server_errors) as count");
        expect(Number(count)).toBe(1);
    });

    it("counts server errors from the last 24 hours and flags ones from the last hour", async () => {
        await record_server_error({ path: "/old", message: "boom" }, now - 25 * hour);
        await record_server_error({ path: "/dashboard", message: "boom" }, now - 3 * hour);

        let health = await get_system_health(now);
        expect(health.errors.last_24h).toBe(1);
        expect(health.errors.status).toBe("ok");

        await record_server_error({ path: "/dashboard/weather", message: "boom" }, now - 5 * minute);
        health = await get_system_health(now);
        expect(health.errors.last_24h).toBe(2);
        expect(health.errors.last_hour).toBe(1);
        expect(health.errors.latest?.path).toBe("/dashboard/weather");
        expect(health.errors.status).toBe("attention");
    });

    it("averages response times from the last hour only", async () => {
        await record_response(5_000, now - 2 * hour);
        for (const ms of [100, 200, 300]) await record_response(ms, now - minute);

        const { response_time } = await get_system_health(now);
        expect(response_time.average_ms).toBe(200);
        expect(response_time.p95_ms).toBe(300);
        expect(response_time.samples).toBe(3);
        expect(response_time.status).toBe("ok");
    });

    it("flags slow pages", async () => {
        for (let i = 0; i < 19; i += 1) await record_response(100, now - minute);
        await record_response(2_500, now - minute);
        await record_response(2_500, now - minute);

        expect((await get_system_health(now)).response_time.status).toBe("attention");
    });

    it("has no response time before any page loads", async () => {
        const { response_time } = await get_system_health(now);
        expect(response_time.average_ms).toBeNull();
        expect(response_time.p95_ms).toBeNull();
    });

    it.each([
        [30_000, "under a minute"],
        [12 * minute, "12m"],
        [2 * hour + 15 * minute, "2h 15m"],
        [76 * hour, "3d 4h"],
    ])("formats %i ms as %s", (ms, text) => {
        expect(format_duration(ms)).toBe(text);
    });
});

describe("system health: cards", () => {
    it("shows uptime, errors and response time", async () => {
        await record_server_error({ path: "/dashboard/weather", message: "boom" }, now - 5 * minute);
        await record_response(120, now - minute);
        await record_response(180, now - minute);

        render(<Health_cards overview={await get_it_overview(now)} />);

        expect(card_value("Uptime")).toBe("2h 15m");
        expect(card_value("Server errors")).toBe("1");
        expect(card_value("Response time")).toBe("150 ms");
        expect(screen.getByText(/Last: \/dashboard\/weather/)).toBeTruthy();
        expect(screen.getByText("1 in the last hour")).toBeTruthy();
    });

    it("counts failed sign-ins from the last 24 hours", async () => {
        await record_activity({ kind: "sign_in_failed", actor: "it@cdrrmo.gov.ph" }, now - hour);
        await record_activity({ kind: "sign_in_failed", actor: "it@cdrrmo.gov.ph" }, now - 25 * hour);

        render(<Health_cards overview={await get_it_overview(now)} />);

        expect(card_value("Failed sign-ins")).toBe("1");
    });

    it("shows a quiet server as healthy", async () => {
        render(<Health_cards overview={await get_it_overview(now)} />);

        expect(card_value("Server errors")).toBe("0");
        expect(card_value("Response time")).toBe("—");
        expect(screen.getByText("None in the last 24 hours")).toBeTruthy();
        expect(screen.getByText("No page loads in the last hour")).toBeTruthy();
        expect(card_value("Failed sign-ins")).toBe("0");
        expect(screen.queryByText(/^\d+ in the last hour$/)).toBeNull();
    });
});
