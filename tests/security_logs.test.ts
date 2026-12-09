// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { record_activity } from "@/lib/admin/system_activity";
import { record_failed_attempt } from "@/lib/auth/lockout";
import {
    filter_security_logs,
    list_security_logs,
    mask_ip,
    parse_security_log_filter,
    security_log_stats,
    security_logs_href,
    type security_log_filter } from "@/lib/it/security_logs";

const minute = 60_000;
const start = Date.parse("2026-12-08T10:00:00+08:00");
const no_filter: security_log_filter = { severity: null, q: "", from: null, to: null, page: 1 };

afterEach(async () => {
});

async function failed(actor: string, ip: string, at: number) {
    await record_activity({ kind: "sign_in_failed", actor, ip }, at);
}

describe("security logs: entries", () => {
    it("shows each security event with its severity, account, masked IP and result, newest first", async () => {
        await record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it", ip: "49.145.3.20" }, start);
        await failed("admin@cdrrmo.gov.ph", "112.205.8.1", start + minute);
        await record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "112.205.8.1" }, start + 2 * minute);
        await record_activity({ kind: "unauthorized_access", actor: "IT Staff", actor_id: "u_it", ip: "10.0.4.4", detail: "/dashboard/users" }, start + 3 * minute);
        await record_activity({ kind: "permissions_updated", actor: "System Administrator", actor_id: "u_admin", ip: "10.0.1.1" }, start + 4 * minute);
        await record_activity({ kind: "password_reset", actor: "System Administrator", actor_id: "u_admin", detail: "IT Staff" }, start + 5 * minute);
        await record_activity({ kind: "announcement_published", actor: "CDRRMO Officer", actor_id: "u_cdrrmo" }, start + 6 * minute);

        const rows = (await list_security_logs()).map(({ event, severity, account, ip, result }) => ({ event, severity, account, ip, result }));

        expect(rows).toEqual([
            { event: "Password changed", severity: "info", account: "admin@cdrrmo.gov.ph", ip: "Unknown", result: "Allowed" },
            { event: "Permission change", severity: "info", account: "admin@cdrrmo.gov.ph", ip: "10.0.xx.xx", result: "Recorded" },
            { event: "Unauthorized access", severity: "warning", account: "it@cdrrmo.gov.ph", ip: "10.0.xx.xx", result: "Blocked" },
            { event: "Failed sign-in", severity: "critical", account: "admin@cdrrmo.gov.ph", ip: "112.205.xx.xx", result: "Account locked" },
            { event: "Failed sign-in", severity: "warning", account: "admin@cdrrmo.gov.ph", ip: "112.205.xx.xx", result: "Blocked" },
            { event: "Successful sign-in", severity: "success", account: "it@cdrrmo.gov.ph", ip: "49.145.xx.xx", result: "Allowed" },
        ]);
    });

    it("masks the host part of IPv4 and IPv6 addresses", async () => {
        expect(mask_ip("112.205.14.9")).toBe("112.205.xx.xx");
        expect(mask_ip("2001:db8:1::5")).toBe("2001:db8:xxxx");
        expect(mask_ip("unknown")).toBe("Unknown");
        expect(mask_ip("not-an-ip")).toBe("Unknown");
        expect(mask_ip("::ffff:112.205.14.9")).toBe("112.205.xx.xx");
        expect(mask_ip("::1")).toBe("This computer");
        expect(mask_ip("127.0.0.1")).toBe("This computer");
    });
});

describe("security logs: repeated failed attempts", () => {
    it("flags 3 failures on one account within 15 minutes, even from different IPs", async () => {
        await failed("admin@cdrrmo.gov.ph", "10.0.0.1", start);
        await failed("admin@cdrrmo.gov.ph", "10.0.0.2", start + 5 * minute);
        await record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "10.0.0.3" }, start + 10 * minute);

        expect((await list_security_logs()).map((entry) => entry.repeated_by)).toEqual([
            { account: true, ip: false },
            { account: true, ip: false },
            { account: true, ip: false },
        ]);
    });

    it("flags 3 failures from one IP across different accounts", async () => {
        await failed("a@example.com", "198.51.100.7", start);
        await failed("b@example.com", "198.51.100.7", start + minute);
        await failed("c@example.com", "198.51.100.7", start + 2 * minute);

        expect((await list_security_logs()).every((entry) => entry.repeated_by.ip && !entry.repeated_by.account)).toBe(true);
    });

    it("does not flag failures spread wider than 15 minutes, ones with an unknown IP, or successful sign-ins", async () => {
        await failed("a@example.com", "unknown", start);
        await failed("b@example.com", "unknown", start + minute);
        await failed("c@example.com", "unknown", start + 2 * minute);
        await failed("d@example.com", "10.0.0.9", start);
        await failed("d@example.com", "10.0.0.8", start + 10 * minute);
        await failed("d@example.com", "10.0.0.7", start + 20 * minute);
        for (let index = 0; index < 3; index++) await record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it", ip: "10.1.1.1" }, start + index);

        expect((await list_security_logs()).some((entry) => entry.repeated_by.account || entry.repeated_by.ip)).toBe(false);
    });
});

describe("security logs: filters", () => {
    async function seed() {
        await failed("admin@cdrrmo.gov.ph", "203.0.113.5", start);
        await record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "203.0.113.5" }, start + minute);
        await record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it", ip: "10.0.4.4" }, start + 2 * 86_400_000);
        return await list_security_logs();
    }

    it("filters by severity", async () => {
        const entries = await seed();
        expect(filter_security_logs(entries, { ...no_filter, severity: "critical" }).map((entry) => entry.result)).toEqual(["Account locked"]);
        expect(filter_security_logs(entries, { ...no_filter, severity: "success" }).map((entry) => entry.event)).toEqual(["Successful sign-in"]);
    });

    it("searches the event, account and masked IP address", async () => {
        const entries = await seed();
        expect(filter_security_logs(entries, { ...no_filter, q: "203.0" })).toHaveLength(2);
        expect(filter_security_logs(entries, { ...no_filter, q: "IT@CDRRMO" })).toHaveLength(1);
        expect(filter_security_logs(entries, { ...no_filter, q: "failed" })).toHaveLength(2);
        // Only the masked address is searchable, so hidden digits can't be probed.
        expect(filter_security_logs(entries, { ...no_filter, q: "113.5" })).toHaveLength(0);
    });

    it("filters by an inclusive date range in Manila time", async () => {
        const entries = await seed();
        expect(filter_security_logs(entries, { ...no_filter, from: "2026-12-10", to: "2026-12-10" }).map((entry) => entry.event)).toEqual(["Successful sign-in"]);
        expect(filter_security_logs(entries, { ...no_filter, to: "2026-12-08" })).toHaveLength(2);
    });

    it("reads filters from the URL, ignores bad values and swaps a backwards range", async () => {
        expect(parse_security_log_filter({ severity: "warning", q: " carla ", from: "2026-12-09", to: "2026-12-01", page: "2" })).toEqual({
            severity: "warning",
            q: "carla",
            from: "2026-12-01",
            to: "2026-12-09",
            page: 2 });
        expect(parse_security_log_filter({ severity: "urgent", from: "yesterday", page: "-1" })).toEqual(no_filter);
    });

    it("writes filters back to the URL", async () => {
        expect(security_logs_href(no_filter)).toBe("/dashboard/security");
        expect(security_logs_href({ ...no_filter, severity: "info", q: "10.0", page: 3 })).toBe("/dashboard/security?q=10.0&severity=info&page=3");
    });
});

describe("security logs: stats", () => {
    it("fills the four cards from the last 24 hours and the locks in force", async () => {
        await failed("admin@cdrrmo.gov.ph", "203.0.113.5", start);
        await failed("admin@cdrrmo.gov.ph", "203.0.113.5", start + minute);
        await record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "203.0.113.5" }, start + 2 * minute);
        await failed("ghost@example.com", "198.51.100.1", start + 3 * minute);
        await record_activity({ kind: "unauthorized_access", actor: "IT Staff", actor_id: "u_it", ip: "10.0.4.4" }, start + 4 * minute);
        await record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it", ip: "10.0.4.4" }, start + 5 * minute);
        await record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it", ip: "10.0.4.4" }, start - 2 * 86_400_000);
        for (let attempt = 0; attempt < 3; attempt++) await record_failed_attempt("admin@cdrrmo.gov.ph", start + 2 * minute);

        expect(await security_log_stats(await list_security_logs(), start + 10 * minute)).toEqual({
            failed_sign_ins: 4,
            most_from_one_account: 3,
            blocked_attempts: 5,
            locked_accounts: 1,
            successful_sign_ins: 1 });
    });
});
