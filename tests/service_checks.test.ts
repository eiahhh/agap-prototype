// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reset_advisories } from "@/lib/cdrrmo/advisories";
import { record_response, record_server_error } from "@/lib/it/system_health";
import { create_backup } from "@/lib/it/backups";
import { memory_backup_storage, use_backup_storage } from "@/lib/it/backup_storage";
import { db } from "@/lib/db/client";
import {
    format_pct,
    get_monitoring_overview,
    run_service_checks,
    summarize_checks,
    type service_id } from "@/lib/it/service_checks";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;
const hour = 60 * minute;

// Deployed with no Blob store connected: the backups service is down until the test ends.
function without_backup_storage() {
    use_backup_storage(undefined);
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("BLOB_STORE_ID", "");
}

afterEach(() => {
    vi.unstubAllEnvs();
});

async function status_of(id: service_id) {
    return (await run_service_checks(now)).find((check) => check.id === id)!;
}

beforeEach(async () => {
    await reset_advisories(now);
    // A backup from an hour ago, so the backups service is healthy unless a test says otherwise.
    await create_backup("IT Staff", now - hour);
});

describe("service checks", () => {
    it("checks the web server, database, authentication, weather feed and backups", async () => {
        const checks = await run_service_checks(now);

        expect(checks.map((check) => check.id)).toEqual(["web", "database", "auth", "weather", "backups"]);
        expect(checks.every((check) => check.status === "operational")).toBe(true);
    });

    it("marks the web server degraded after a server error in the last hour", async () => {
        await record_server_error({ path: "/dashboard", message: "boom" }, now - 5 * minute);

        const web = await status_of("web");
        expect(web.status).toBe("degraded");
        expect(web.note).toBe("1 server errors in the last hour");
    });

    it("marks the web server degraded when pages are slow, and reports its average latency", async () => {
        for (let i = 0; i < 10; i += 1) await record_response(1_500, now - minute);

        const web = await status_of("web");
        expect(web.status).toBe("degraded");
        expect(web.latency_ms).toBe(1_500);
    });

    it("times the database and authentication probes", async () => {
        const [database, auth] = [await status_of("database"), await status_of("auth")];

        expect(database.latency_ms).toBeGreaterThanOrEqual(0);
        expect(database.note).toMatch(/^\d+ records readable · [\d.]+ (B|KB|MB) · \d+ connections?$/);
        expect(auth.note).toBe("Sessions sign and verify");
    });
});

describe("backups check", () => {
    it("is degraded when there are no backups or the daily one is overdue", async () => {
        await db().query("delete from backups");
        expect(await status_of("backups")).toMatchObject({ status: "degraded", note: "No backups yet" });

        await create_backup("IT Staff", now - 30 * hour);
        expect(await status_of("backups")).toMatchObject({ status: "degraded", note: "The daily backup is overdue" });
    });

    it("is degraded when the last backup failed, and down when storage isn't set up", async () => {
        const storage = memory_backup_storage();
        use_backup_storage(storage);
        storage.failing = true;
        await expect(create_backup("IT Staff", now - minute)).rejects.toThrow("Backup failed: Storage is unreachable");
        expect(await status_of("backups")).toMatchObject({ status: "degraded", note: "Last backup failed: Storage is unreachable" });

        without_backup_storage();
        expect(await status_of("backups")).toMatchObject({ status: "down", note: expect.stringMatching(/^Backup storage isn't set up/) });
    });

    it("is operational with a recent backup, naming where it is stored", async () => {
        expect(await status_of("backups")).toMatchObject({ status: "operational", note: expect.stringMatching(/· Test storage$/) });
    });
});

describe("monitoring overview", () => {
    it("counts healthy services and warnings", async () => {
        without_backup_storage();
        await record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        const overview = await get_monitoring_overview(now);

        expect(overview.healthy).toBe(3);
        expect(overview.warnings).toBe(2);
        expect(overview.down.map((check) => check.id)).toEqual(["backups"]);
        expect(overview.degraded.map((check) => check.id)).toEqual(["web"]);
    });

    it("works out uptime from the checks saved in the database", async () => {
        await run_service_checks(now - 3 * minute);
        await run_service_checks(now - 2 * minute);
        await run_service_checks(now - minute);
        without_backup_storage();
        const checks = await run_service_checks(now);

        const overview = await summarize_checks(checks, now);
        const backups = overview.services.find((service) => service.id === "backups")!;
        expect(backups.uptime_pct).toBe(75);
        expect(overview.services.find((service) => service.id === "web")!.uptime_pct).toBe(100);
        expect(overview.availability_pct).toBeCloseTo((4 * 100 + 75) / 5);
        const [{ count }] = await db().query<{ count: number }>("select count(*)::int as count from service_checks");
        expect(count).toBe(4 * 5);
    });

    it.each([
        [100, "100%"],
        [99.976, "99.97%"],
        [75, "75.00%"],
    ])("formats %d as %s", (value, text) => {
        expect(format_pct(value)).toBe(text);
    });
});
