import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Activity_feed, Category_chips } from "@/components/admin/activity_feed";
import {
    activity_actors,
    activity_href,
    activity_stats,
    activity_title,
    filter_activity,
    group_by_day,
    parse_activity_filter,
    type activity_filter } from "@/lib/admin/activity_feed";
import { list_all_activity, record_activity } from "@/lib/admin/system_activity";

const now = Date.UTC(2026, 11, 3, 4, 0); // Thu Dec 3, 12:00 PM in Manila
const hour = 3_600_000;
const no_filter: activity_filter = { q: "", category: null, actor: null, date: null, page: 1 };

async function seed_log() {
    await record_activity({ kind: "user_created", actor: "Joel Bautista", detail: "Carla Dizon" }, now - 26 * hour); // Wed 10 AM
    await record_activity({ kind: "user_deactivated", actor: "Joel Bautista", detail: "Paolo Reyes" }, now - 20 * hour); // Wed 4 PM
    await record_activity({ kind: "sign_in_failed", actor: "carla.dizon@cdrrmo.gov.ph" }, now - 4 * hour); // Thu 8 AM
    await record_activity({ kind: "permissions_updated", actor: "Joel Bautista", detail: "IT Staff" }, now - 3 * hour);
    await record_activity({ kind: "signed_in", actor: "Maria Cruz" }, now - 2 * hour);
    await record_activity({ kind: "user_reactivated", actor: "Joel Bautista", detail: "Mariel Santos" }, now - hour);
    return await list_all_activity();
}

async function titles(filter: Partial<activity_filter>) {
    return filter_activity(await list_all_activity(), { ...no_filter, ...filter }).map(activity_title);
}

beforeEach(async () => {
    await seed_log();
});

afterEach(async () => {
    cleanup();
});

describe("parse_activity_filter and activity_href", () => {
    it("reads valid values and ignores the rest", async () => {
        expect(parse_activity_filter({ q: " paolo ", category: "roles", actor: "Joel Bautista", date: "2026-12-03", page: "2" })).toEqual({
            q: "paolo",
            category: "roles",
            actor: "Joel Bautista",
            date: "2026-12-03",
            page: 2 });
        expect(parse_activity_filter({ category: "billing", date: "today", page: "x" })).toEqual(no_filter);
    });

    it("round-trips through the URL", async () => {
        const filter: activity_filter = { q: "rain", category: "records", actor: "Maria Cruz", date: "2026-12-01", page: 2 };
        expect(activity_href(no_filter)).toBe("/dashboard/activity");
        expect(parse_activity_filter(Object.fromEntries(new URL(activity_href(filter), "http://x").searchParams))).toEqual(filter);
    });
});

describe("activity titles", () => {
    it("reads like the design", async () => {
        expect(await titles({})).toEqual([
            "Mariel Santos activated",
            "Maria Cruz signed in",
            "IT Staff permissions updated",
            "Failed sign-in attempt",
            "Paolo Reyes deactivated",
            "Invitation created for Carla Dizon",
        ]);
    });
});

describe("filter_activity", () => {
    it("filters by category", async () => {
        expect(await titles({ category: "accounts" })).toEqual(["Mariel Santos activated", "Paolo Reyes deactivated", "Invitation created for Carla Dizon"]);
        expect(await titles({ category: "sign_ins" })).toEqual(["Maria Cruz signed in", "Failed sign-in attempt"]);
        expect(await titles({ category: "roles" })).toEqual(["IT Staff permissions updated"]);
    });

    it("filters by user", async () => {
        expect(await titles({ actor: "Maria Cruz" })).toEqual(["Maria Cruz signed in"]);
        expect(await titles({ actor: "carla.dizon@cdrrmo.gov.ph" })).toEqual(["Failed sign-in attempt"]);
    });

    it("filters by Manila date", async () => {
        expect(await titles({ date: "2026-12-02" })).toEqual(["Paolo Reyes deactivated", "Invitation created for Carla Dizon"]);
        expect(await titles({ date: "2026-11-01" })).toEqual([]);
    });

    it("searches titles, people and details, and combines filters", async () => {
        expect(await titles({ q: "carla" })).toEqual(["Failed sign-in attempt", "Invitation created for Carla Dizon"]);
        expect(await titles({ q: "carla", category: "accounts" })).toEqual(["Invitation created for Carla Dizon"]);
    });

    it("lists everyone in the log for the user filter", async () => {
        expect(activity_actors(await list_all_activity())).toEqual(["carla.dizon@cdrrmo.gov.ph", "Joel Bautista", "Maria Cruz"]);
    });
});

describe("group_by_day and activity_stats", () => {
    it("groups under Today, Yesterday or the date", async () => {
        await record_activity({ kind: "signed_in", actor: "Ana Cruz" }, now - 5 * 24 * hour);
        const days = group_by_day(filter_activity(await list_all_activity(), no_filter), now);

        expect(days.map((day) => [day.label, day.entries.length])).toEqual([
            ["Today", 4],
            ["Yesterday", 2],
            ["Sat, Nov 28, 2026", 1],
        ]);
    });

    it("counts today's events, recent account and role changes, and failed sign-ins", async () => {
        expect(activity_stats(await list_all_activity(), now)).toEqual({ today: 4, account_changes: 3, role_changes: 1, failed_sign_ins: 1 });
        expect(activity_stats(await list_all_activity(), now + 30 * hour)).toMatchObject({ failed_sign_ins: 0, account_changes: 1 });
    });
});

describe("Activity_feed and Category_chips", () => {
    it("shows each entry with who, category and time, linking to its detail page", async () => {
        render(<Activity_feed days={group_by_day(filter_activity(await list_all_activity(), no_filter), now)} />);

        const today = screen.getByRole("region", { name: "Today" });
        const link = within(today).getByRole("link", { name: /Mariel Santos activated/ });
        expect(link.textContent).toContain("Joel Bautista · Accounts");
        expect(link.textContent).toContain("11:00 AM");
        expect(link.getAttribute("href")).toMatch(/^\/dashboard\/activity\/\d+$/);
    });

    it("marks the chosen category and keeps the other filters", async () => {
        render(<Category_chips filter={{ ...no_filter, category: "roles", actor: "Joel Bautista", page: 3 }} />);

        const chips = screen.getByRole("navigation", { name: "Filter by category" });
        expect(within(chips).getByRole("link", { name: "Roles" }).getAttribute("aria-current")).toBe("page");
        expect(within(chips).getByRole("link", { name: "All" }).getAttribute("href")).toBe("/dashboard/activity?actor=Joel+Bautista");
        expect(within(chips).getByRole("link", { name: "Sign-ins" }).getAttribute("href")).toBe(
            "/dashboard/activity?category=sign_ins&actor=Joel+Bautista",
        );
    });
});
