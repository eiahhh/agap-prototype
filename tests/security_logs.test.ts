// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { clear_system_activity, record_activity } from "@/lib/admin/system_activity";
import {
    filter_security_logs,
    list_security_logs,
    parse_security_log_filter,
    security_log_stats,
    security_logs_href,
    type security_log_filter,
} from "@/lib/it/security_logs";

const minute = 60_000;
const start = Date.parse("2026-12-08T10:00:00+08:00");
const no_filter: security_log_filter = { severity: null, ip: null, from: null, to: null, page: 1 };

afterEach(() => clear_system_activity());

function failed(actor: string, ip: string, at: number) {
    record_activity({ kind: "sign_in_failed", actor, ip }, at);
}

describe("security logs: entries", () => {
    it("lists only security events, newest first, with account, role and IP", () => {
        record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it", ip: "10.0.0.1" }, start);
        failed("admin@cdrrmo.gov.ph", "10.0.0.2", start + minute);
        record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "10.0.0.2" }, start + 2 * minute);
        record_activity({ kind: "password_reset_requested", actor: "it@cdrrmo.gov.ph", ip: "10.0.0.3" }, start + 3 * minute);
        record_activity({ kind: "unauthorized_access", actor: "IT Staff", actor_id: "u_it", ip: "10.0.0.4", detail: "/dashboard/users" }, start + 4 * minute);

        const entries = list_security_logs();

        expect(entries.map((entry) => entry.event)).toEqual(["unauthorized_access", "password_reset", "lockout", "failed_sign_in"]);
        expect(entries[0]).toMatchObject({ account: "IT Staff", role: "it_staff", ip: "10.0.0.4", severity: "medium", detail: "Tried to open /dashboard/users" });
        expect(entries[2]).toMatchObject({ account: "System Administrator", email: "admin@cdrrmo.gov.ph", severity: "high" });
        expect(entries[3]).toMatchObject({ severity: "low", detail: "Wrong password" });
    });

    it("shows unknown for events logged without an IP, and marks emails with no account", () => {
        record_activity({ kind: "sign_in_failed", actor: "ghost@example.com" }, start);

        expect(list_security_logs()[0]).toMatchObject({ ip: "unknown", role: null, detail: "No account with this email" });
    });
});

describe("security logs: repeated failed attempts", () => {
    it("flags 3 failures on one account within 15 minutes, even from different IPs", () => {
        failed("admin@cdrrmo.gov.ph", "10.0.0.1", start);
        failed("admin@cdrrmo.gov.ph", "10.0.0.2", start + 5 * minute);
        failed("admin@cdrrmo.gov.ph", "10.0.0.3", start + 10 * minute);

        const entries = list_security_logs();

        expect(entries.every((entry) => entry.repeated_by.account && !entry.repeated_by.ip)).toBe(true);
        expect(entries.every((entry) => entry.severity === "high")).toBe(true);
    });

    it("flags 3 failures from one IP across different accounts", () => {
        failed("a@example.com", "198.51.100.7", start);
        failed("b@example.com", "198.51.100.7", start + minute);
        failed("c@example.com", "198.51.100.7", start + 2 * minute);

        const entries = list_security_logs();

        expect(entries.every((entry) => entry.repeated_by.ip && !entry.repeated_by.account)).toBe(true);
    });

    it("does not flag failures spread wider than 15 minutes, or ones with an unknown IP", () => {
        failed("a@example.com", "unknown", start);
        failed("b@example.com", "unknown", start + minute);
        failed("c@example.com", "unknown", start + 2 * minute);
        failed("d@example.com", "10.0.0.9", start);
        failed("d@example.com", "10.0.0.8", start + 10 * minute);
        failed("d@example.com", "10.0.0.7", start + 20 * minute);

        const entries = list_security_logs();

        expect(entries.some((entry) => entry.repeated_by.account || entry.repeated_by.ip)).toBe(false);
        expect(entries.every((entry) => entry.severity === "low")).toBe(true);
    });
});

describe("security logs: filters", () => {
    function seed() {
        failed("admin@cdrrmo.gov.ph", "203.0.113.5", start);
        record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "203.0.113.5" }, start + minute);
        record_activity({ kind: "unauthorized_access", actor: "IT Staff", actor_id: "u_it", ip: "10.0.0.4", detail: "/dashboard/users" }, start + 2 * 86_400_000);
        return list_security_logs();
    }

    it("filters by severity", () => {
        expect(filter_security_logs(seed(), { ...no_filter, severity: "high" }).map((entry) => entry.event)).toEqual(["lockout"]);
    });

    it("filters by any part of the IP", () => {
        const entries = seed();
        expect(filter_security_logs(entries, { ...no_filter, ip: "203.0.113" })).toHaveLength(2);
        expect(filter_security_logs(entries, { ...no_filter, ip: "10.0" }).map((entry) => entry.event)).toEqual(["unauthorized_access"]);
    });

    it("filters by an inclusive date range in Manila time", () => {
        const entries = seed();
        expect(filter_security_logs(entries, { ...no_filter, from: "2026-12-10", to: "2026-12-10" }).map((entry) => entry.event)).toEqual(["unauthorized_access"]);
        expect(filter_security_logs(entries, { ...no_filter, to: "2026-12-08" })).toHaveLength(2);
    });

    it("reads filters from the URL, ignores bad values and swaps a backwards range", () => {
        expect(parse_security_log_filter({ severity: "high", ip: " 10.0.0.4 ", from: "2026-12-09", to: "2026-12-01", page: "2" })).toEqual({
            severity: "high",
            ip: "10.0.0.4",
            from: "2026-12-01",
            to: "2026-12-09",
            page: 2,
        });
        expect(parse_security_log_filter({ severity: "urgent", ip: "<script>", from: "yesterday", page: "-1" })).toEqual(no_filter);
    });

    it("writes filters back to the URL", () => {
        expect(security_logs_href(no_filter)).toBe("/dashboard/security");
        expect(security_logs_href({ ...no_filter, severity: "low", ip: "10.0", page: 3 })).toBe("/dashboard/security?severity=low&ip=10.0&page=3");
    });
});

describe("security logs: stats", () => {
    it("counts the last 24 hours, and accounts and IPs with repeated failures", () => {
        failed("admin@cdrrmo.gov.ph", "203.0.113.5", start);
        failed("admin@cdrrmo.gov.ph", "203.0.113.5", start + minute);
        failed("admin@cdrrmo.gov.ph", "203.0.113.5", start + 2 * minute);
        record_activity({ kind: "account_locked", actor: "admin@cdrrmo.gov.ph", ip: "203.0.113.5" }, start + 3 * minute);
        record_activity({ kind: "unauthorized_access", actor: "IT Staff", actor_id: "u_it", ip: "10.0.0.4" }, start - 2 * 86_400_000);

        expect(security_log_stats(list_security_logs(), start + 10 * minute)).toEqual({
            failed_sign_ins: 3,
            lockouts: 1,
            unauthorized: 0,
            repeated_sources: 2,
        });
    });
});
