import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Archive_view } from "@/components/admin/archive_view";
import {
    account_change_rows,
    announcement_rows,
    archive_href,
    archive_to_csv,
    filter_archive,
    parse_archive_filter,
    weather_rows,
    type archive_filter } from "@/lib/admin/archive";
import { list_all_activity, record_activity } from "@/lib/admin/system_activity";
import { list_advisories, reset_advisories } from "@/lib/cdrrmo/advisories";
import { get_weather_history } from "@/lib/cdrrmo/weather_history";
import { list_users } from "@/lib/auth/demo_users";

async function users_by_id() {
    return new Map((await list_users()).map((user) => [user.id, user]));
}

const now = Date.UTC(2026, 10, 26, 2, 0); // Thu Nov 26, 10:00 AM in Manila
const no_filter: archive_filter = { tab: "announcements", q: "", from: null, page: 1 };

beforeEach(async () => {
    await reset_advisories(now);
});

afterEach(async () => {
    cleanup();
});

describe("parse_archive_filter and archive_href", () => {
    it("reads valid values and ignores the rest", async () => {
        expect(parse_archive_filter({ tab: "accounts", q: " ana ", from: "2026-11-01", page: "2" })).toEqual({
            tab: "accounts",
            q: "ana",
            from: "2026-11-01",
            page: 2 });
        expect(parse_archive_filter({ tab: "secrets", from: "Nov 1", page: "0" })).toEqual(no_filter);
    });

    it("round-trips through the URL, leaving out defaults", async () => {
        expect(archive_href(no_filter)).toBe("/dashboard/records");
        const filter: archive_filter = { tab: "weather", q: "rain", from: "2026-11-01", page: 3 };
        const href = archive_href(filter);

        expect(href).toBe("/dashboard/records?tab=weather&q=rain&from=2026-11-01&page=3");
        expect(parse_archive_filter(Object.fromEntries(new URL(href, "http://x").searchParams))).toEqual(filter);
        expect(archive_href(filter, "/dashboard/records/archive")).toMatch(/^\/dashboard\/records\/archive\?/);
    });
});

describe("announcement_rows", () => {
    it("lists every notice newest first, with numbered IDs, the officer and a status", async () => {
        const rows = announcement_rows(await list_advisories(), await users_by_id());

        expect(rows).toHaveLength((await list_advisories()).length);
        expect(rows.map((row) => row.at)).toEqual([...rows.map((row) => row.at)].sort((a, b) => b - a));
        expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
        expect(rows.every((row) => /^AGP-\d{4}-\d{3}$/.test(row.id))).toBe(true);
        expect(rows.some((row) => row.recorded_by === "CDRRMO Officer")).toBe(true);
        expect(rows.some((row) => row.status === "Published" && row.tone === "success")).toBe(true);
        expect(rows.some((row) => row.status === "Cancelled" && row.tone === "danger")).toBe(true);
    });
});

describe("weather_rows", () => {
    it("makes one recorded report per day, newest first", async () => {
        const rows = weather_rows(get_weather_history(7, now));

        expect(rows).toHaveLength(7);
        expect(rows[0].id).toBe("WX-20261126");
        expect(rows[0].title).toMatch(/^(No rain|Light rain|Moderate rain|Heavy rain|Intense rain) · Heat index \d+°C · [\d.]+ mm$/);
        expect(rows.every((row) => row.recorded_by === "PAGASA sample feed" && row.status === "Recorded")).toBe(true);
    });
});

describe("account_change_rows", () => {
    it("keeps account and role changes, written as plain sentences", async () => {
        await record_activity({ kind: "signed_in", actor: "IT Staff" }, now);
        await record_activity({ kind: "user_deactivated", actor: "System Administrator", detail: "Paolo Reyes" }, now + 1);
        await record_activity({ kind: "permissions_updated", actor: "System Administrator", detail: "IT Staff" }, now + 2);
        await record_activity({ kind: "user_reactivated", actor: "System Administrator", detail: "Mariel Santos" }, now + 3);

        const rows = account_change_rows(await list_all_activity());

        expect(rows.map((row) => [row.id, row.title])).toEqual([
            ["ACC-0004", "Mariel Santos activated"],
            ["ACC-0003", "Role permission updated · IT Staff"],
            ["ACC-0002", "Paolo Reyes deactivated"],
        ]);
        expect(rows.every((row) => row.status === "Completed" && row.recorded_by === "System Administrator")).toBe(true);
    });
});

describe("filter_archive", () => {
    it("searches title, ID, recorder and status, and keeps rows from the date on", async () => {
        const rows = announcement_rows(await list_advisories(), await users_by_id());
        const first = rows[0];

        expect(filter_archive(rows, { ...no_filter, q: first.id.toLowerCase() })).toEqual([first]);
        expect(filter_archive(rows, { ...no_filter, q: "cancelled" }).every((row) => row.status === "Cancelled")).toBe(true);
        expect(filter_archive(rows, { ...no_filter, from: "2026-11-26" }).every((row) => row.at >= Date.UTC(2026, 10, 25, 16))).toBe(true);
        expect(filter_archive(rows, { ...no_filter, from: "2099-01-01" })).toEqual([]);
    });
});

describe("archive_to_csv", () => {
    it("writes a header, one row per record, quoting where needed", async () => {
        const csv = archive_to_csv([
            { id: "ACC-0001", title: 'Ana "AC" Cruz, invited', recorded_by: "System Administrator", at: now, status: "Completed", tone: "success" },
        ]);
        const lines = csv.replace(/^﻿/, "").trimEnd().split("\r\n");

        expect(csv.startsWith("﻿")).toBe(true);
        expect(lines[0]).toBe("ID,Record,Recorded by,Date,Status");
        expect(lines[1]).toBe('ACC-0001,"Ana ""AC"" Cruz, invited",System Administrator,"Nov 26, 2026, 10:00 AM",Completed');
    });
});

describe("Archive_view", () => {
    async function show(filter: archive_filter) {
        const rows = announcement_rows(await list_advisories(), await users_by_id());
        render(<Archive_view filter={filter} rows={rows.slice(0, 10)} total={rows.length} page={1} pages={2} export_href="/dashboard/records/archive" />);
        return rows;
    }

    it("shows the three tabs, the table and the export link", async () => {
        const rows = await show(no_filter);

        const tabs = screen.getByRole("navigation", { name: "Record type" });
        expect(within(tabs).getByRole("link", { name: "Announcements" }).getAttribute("aria-current")).toBe("page");
        expect(within(tabs).getByRole("link", { name: "Weather reports" }).getAttribute("href")).toBe("/dashboard/records?tab=weather");
        expect(within(tabs).getByRole("link", { name: "Account changes" }).getAttribute("href")).toBe("/dashboard/records?tab=accounts");
        expect(screen.getByRole("link", { name: "Export CSV" }).getAttribute("href")).toBe("/dashboard/records/archive");
        expect(screen.getByRole("rowheader", { name: new RegExp(rows[0].id) })).toBeTruthy();
        expect(screen.getByText(`Showing 1–10 of ${rows.length}`)).toBeTruthy();
        expect(screen.getByText("Records are retained for audit and cannot be edited or deleted.")).toBeTruthy();
    });

    it("offers to clear filters when nothing matches", async () => {
        render(<Archive_view filter={{ ...no_filter, q: "zzz" }} rows={[]} total={0} page={1} pages={1} export_href="/x" />);

        expect(screen.getByText("No records match these filters.")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe("/dashboard/records");
    });
});
