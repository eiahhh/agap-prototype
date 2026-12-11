import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { User_log_table } from "@/components/it/user_log_table";
import { record_activity } from "@/lib/admin/system_activity";
import { record_page_view } from "@/lib/it/page_views";
import {
    filter_user_logs,
    list_user_logs,
    page_name,
    parse_user_log_filter,
    user_log_people,
    user_log_stats,
    user_logs_href,
    type user_log_filter } from "@/lib/it/user_logs";

// 10:00 AM Manila on Dec 4.
const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

const no_filter: user_log_filter = { user: null, role: null, action: null, from: null, to: null, page: 1 };

async function seed() {
    await record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it" }, now - 3 * hour);
    await record_page_view("u_it", "/dashboard/monitoring", now - 2 * hour);
    await record_activity({ kind: "signed_out", actor: "IT Staff", actor_id: "u_it" }, now - hour);
    await record_activity({ kind: "sign_in_failed", actor: "admin@cdrrmo.gov.ph" }, now - 30 * minute);
    await record_activity({ kind: "sign_in_failed", actor: "ghost@example.com" }, now - 20 * minute);
    await record_activity({ kind: "records_exported", actor: "CDRRMO Officer", actor_id: "u_cdrrmo", detail: "Announcement records · 4 rows" }, now - 2 * day);
    await record_page_view("u_admin", "/dashboard/users/u_it/edit", now - 10 * minute);
}

async function keys(filter: Partial<user_log_filter>) {
    return filter_user_logs(await list_user_logs(), { ...no_filter, ...filter }).map((entry) => `${entry.action}:${entry.user}`);
}

beforeEach(async () => {
    await seed();
});

afterEach(async () => {
    cleanup();
});

describe("user logs: entries", () => {
    it("lists sign-ins, sign-outs, failed sign-ins, page visits and actions, newest first", async () => {
        expect(await keys({})).toEqual([
            "page_view:System Administrator",
            "sign_in_failed:ghost@example.com",
            "sign_in_failed:admin@cdrrmo.gov.ph",
            "sign_out:IT Staff",
            "page_view:IT Staff",
            "sign_in:IT Staff",
            "action:CDRRMO Officer",
        ]);
    });

    it("describes each event with the account's role", async () => {
        const [edit, ghost, wrong_password, , monitoring, , exported] = await list_user_logs();

        expect(edit).toMatchObject({ role: "super_admin", detail: "Opened User management · /dashboard/users/u_it/edit", href: "/dashboard/users/u_it/edit" });
        expect(ghost).toMatchObject({ role: null, detail: "No account with this email", user_key: "ghost@example.com" });
        expect(wrong_password).toMatchObject({ role: "super_admin", detail: "Wrong password", user_key: "u_admin" });
        expect(monitoring.detail).toBe("Opened System monitoring · /dashboard/monitoring");
        expect(exported).toMatchObject({ role: "cdrrmo", detail: "Exported records · Announcement records · 4 rows" });
    });

    it.each([
        ["/dashboard", "Dashboard"],
        ["/dashboard/activity/12", "System activity"],
        ["/dashboard/unknown", "Dashboard"],
        ["/elsewhere", "/elsewhere"],
    ])("names %s as %s", (path, name) => {
        expect(page_name(path)).toBe(name);
    });
});

describe("user logs: filters", () => {
    it("filters by user, including people without an account", async () => {
        expect(await keys({ user: "u_it" })).toEqual(["sign_out:IT Staff", "page_view:IT Staff", "sign_in:IT Staff"]);
        expect(await keys({ user: "ghost@example.com" })).toEqual(["sign_in_failed:ghost@example.com"]);
    });

    it("counts failed sign-ins for an existing account under that account", async () => {
        expect(await keys({ user: "u_admin" })).toEqual(["page_view:System Administrator", "sign_in_failed:admin@cdrrmo.gov.ph"]);
    });

    it("filters by role", async () => {
        expect(await keys({ role: "cdrrmo" })).toEqual(["action:CDRRMO Officer"]);
        expect(await keys({ role: "super_admin" })).toHaveLength(2);
    });

    it("filters by action", async () => {
        expect(await keys({ action: "sign_in_failed" })).toEqual(["sign_in_failed:ghost@example.com", "sign_in_failed:admin@cdrrmo.gov.ph"]);
        expect(await keys({ action: "page_view" })).toHaveLength(2);
    });

    it("filters by an inclusive date range in Manila time", async () => {
        expect(await keys({ from: "2026-12-04", to: "2026-12-04" })).toHaveLength(6);
        expect(await keys({ to: "2026-12-02" })).toEqual(["action:CDRRMO Officer"]);
        expect(await keys({ from: "2026-12-03" })).toHaveLength(6);
    });

    it("combines filters", async () => {
        expect(await keys({ user: "u_it", action: "page_view", from: "2026-12-04" })).toEqual(["page_view:IT Staff"]);
    });

    it("reads filters from the URL and ignores bad values", async () => {
        expect(parse_user_log_filter({ user: "u_it", role: "it_staff", action: "page_view", from: "2026-12-01", to: "2026-12-04", page: "2" })).toEqual({
            user: "u_it",
            role: "it_staff",
            action: "page_view",
            from: "2026-12-01",
            to: "2026-12-04",
            page: 2 });
        expect(parse_user_log_filter({ role: "guest", action: "hack", from: "yesterday", page: "-1" })).toEqual(no_filter);
    });

    it("swaps a date range entered backwards", async () => {
        expect(parse_user_log_filter({ from: "2026-12-04", to: "2026-12-01" })).toMatchObject({ from: "2026-12-01", to: "2026-12-04" });
    });

    it("writes filters back to the URL", async () => {
        expect(user_logs_href({ ...no_filter, user: "u_it", action: "sign_in", from: "2026-12-01", page: 3 })).toBe(
            "/dashboard/logs?user=u_it&action=sign_in&from=2026-12-01&page=3",
        );
        expect(user_logs_href(no_filter)).toBe("/dashboard/logs");
    });

    it("lists everyone in the log for the user filter", async () => {
        expect(user_log_people(await list_user_logs()).map((person) => person.label)).toEqual([
            "CDRRMO Officer (cdrrmo@cdrrmo.gov.ph)",
            "ghost@example.com",
            "IT Staff (it@cdrrmo.gov.ph)",
            "System Administrator (admin@cdrrmo.gov.ph)",
        ]);
    });
});

describe("user logs: stats and table", () => {
    it("counts the last 24 hours", async () => {
        expect(user_log_stats(await list_user_logs(), now)).toEqual({ sign_ins: 1, failed_sign_ins: 2, page_views: 2, active_users: 2 });
    });

    it("shows each event with its badge, account, role, details and time", async () => {
        render(<User_log_table entries={await list_user_logs()} now={now} />);

        const row = screen.getByText("ghost@example.com").closest("tr")!;
        expect(within(row).getByText("Failed sign-in")).toBeTruthy();
        expect(within(row).getByText("No account")).toBeTruthy();
        expect(within(row).getByText(/^Today · 9:40\sAM$/)).toBeTruthy();

        const export_row = screen.getByText("CDRRMO Officer").closest("tr")!;
        expect(within(export_row).getByText(/^Dec 2 · /)).toBeTruthy();
        expect(within(export_row).getByText("CDRRMO Personnel")).toBeTruthy();

        expect(screen.getByRole("link", { name: "Opened System monitoring · /dashboard/monitoring" }).getAttribute("href")).toBe("/dashboard/monitoring");
    });
});
