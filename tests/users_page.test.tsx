import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

// The table's row buttons import server actions; their Next.js modules only need to load here.
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { Users_table } from "@/components/admin/users_table";
import { create_user_account, deactivate_user } from "@/lib/admin/user_management";
import { count_users, filter_users, format_last_active, initials, parse_user_filter, users_href, type user_filter } from "@/lib/admin/user_list";
import { list_users } from "@/lib/auth/demo_users";
import { paginate } from "@/lib/cdrrmo/records";

const no_filter: user_filter = { q: "", role: null, status: null, page: 1 };

async function names(filter: Partial<user_filter>) {
    return filter_users(await list_users(), { ...no_filter, ...filter }).map((user) => user.name);
}

beforeEach(async () => {
});

afterEach(async () => {
    cleanup();
});

describe("parse_user_filter", () => {
    it("reads valid values and ignores the rest", async () => {
        expect(parse_user_filter({ q: "  ana ", role: "it_staff", status: "deactivated", page: "2" })).toEqual({
            q: "ana",
            role: "it_staff",
            status: "deactivated",
            page: 2 });
        expect(parse_user_filter({ role: "owner", status: "banned", page: "-1" })).toEqual(no_filter);
    });

    it("round-trips through the URL, leaving out defaults", async () => {
        expect(users_href(no_filter)).toBe("/dashboard/users");
        const filter: user_filter = { q: "head", role: "cdrrmo", status: "active", page: 3 };
        const href = users_href(filter);

        expect(href).toBe("/dashboard/users?q=head&role=cdrrmo&status=active&page=3");
        expect(parse_user_filter(Object.fromEntries(new URL(href, "http://x").searchParams))).toEqual(filter);
    });
});

describe("filter_users", () => {
    it("lists everyone by name", async () => {
        expect(await names({})).toEqual(["CDRRMO Head", "CDRRMO Officer", "IT Staff", "System Administrator"]);
    });

    it("searches name, email and employee ID, ignoring case", async () => {
        expect(await names({ q: "head" })).toEqual(["CDRRMO Head"]);
        expect(await names({ q: "ADMIN@" })).toEqual(["System Administrator"]);
        expect(await names({ q: "cdrrmo-0004" })).toEqual(["IT Staff"]);
    });

    it("filters by role and status", async () => {
        await deactivate_user("u_cdrrmo_head", "u_admin");

        expect(await names({ role: "cdrrmo" })).toEqual(["CDRRMO Head", "CDRRMO Officer"]);
        expect(await names({ role: "cdrrmo", status: "active" })).toEqual(["CDRRMO Officer"]);
        expect(await names({ status: "deactivated" })).toEqual(["CDRRMO Head"]);
    });

    it("pages through long lists, 10 at a time", async () => {
        for (let index = 0; index < 11; index += 1) {
            await create_user_account(
                { name: `Staff ${index}`, email: `staff${index}@cdrrmo.gov.ph`, role: "it_staff", employee_id: "" },
                "u_admin",
            );
        }
        const all = filter_users(await list_users(), no_filter);

        expect(paginate(all, 1, 10).rows).toHaveLength(10);
        expect(paginate(all, 2, 10)).toMatchObject({ page: 2, pages: 2 });
        expect(paginate(all, 2, 10).rows).toHaveLength(5);
    });
});

describe("count_users", () => {
    it("counts each status", async () => {
        const invited = await create_user_account({ name: "Belle Mariano", email: "belle@cdrrmo.gov.ph", role: "cdrrmo", employee_id: "" }, "u_admin");
        if (!invited.ok) throw new Error("setup failed");
        await deactivate_user("u_it", "u_admin");

        expect(count_users(await list_users())).toEqual({ total: 5, active: 3, pending: 1, deactivated: 1 });
    });
});

describe("format_last_active and initials", () => {
    const now = Date.UTC(2026, 11, 3, 4, 0); // Dec 3, 12:00 PM in Manila

    it("says today, yesterday, or the date, in Manila time", async () => {
        expect(format_last_active(undefined, now)).toBe("Never signed in");
        expect(format_last_active(Date.UTC(2026, 11, 3, 2, 28), now)).toBe("Today · 10:28 AM");
        expect(format_last_active(Date.UTC(2026, 11, 2, 8, 55), now)).toBe("Yesterday · 4:55 PM");
        expect(format_last_active(Date.UTC(2026, 6, 22, 5, 10), now)).toBe("Jul 22 · 1:10 PM");
    });

    it("uses first and last initials", async () => {
        expect(initials("Maria Cruz")).toBe("MC");
        expect(initials("Rico  de la Villanueva")).toBe("RV");
        expect(initials("Admin")).toBe("A");
    });
});

describe("Users_table", () => {
    it("shows each user's role, status and the one action that fits", async () => {
        const invited = await create_user_account({ name: "Belle Mariano", email: "belle@cdrrmo.gov.ph", role: "cdrrmo", employee_id: "" }, "u_admin");
        if (!invited.ok) throw new Error("setup failed");
        await deactivate_user("u_it", "u_admin");
        render(<Users_table users={filter_users(await list_users(), no_filter)} current_user_id="u_admin" />);

        const row = (email: string) => screen.getAllByRole("row").find((candidate) => candidate.textContent!.includes(email))!;

        expect(within(row("belle@cdrrmo.gov.ph")).getByText("Pending")).toBeTruthy();
        expect(within(row("belle@cdrrmo.gov.ph")).getByRole("button", { name: "Approve Belle Mariano" })).toBeTruthy();
        expect(within(row("belle@cdrrmo.gov.ph")).getByText("Never signed in")).toBeTruthy();
        expect(within(row("it@cdrrmo.gov.ph")).getByText("Inactive")).toBeTruthy();
        expect(within(row("it@cdrrmo.gov.ph")).getByRole("button", { name: "Activate IT Staff" })).toBeTruthy();
        expect(within(row("head@cdrrmo.gov.ph")).getByRole("button", { name: "Deactivate CDRRMO Head" })).toBeTruthy();
        expect(within(row("head@cdrrmo.gov.ph")).getByRole("link", { name: "CDRRMO Head" }).getAttribute("href")).toBe(
            "/dashboard/users/u_cdrrmo_head/edit",
        );
    });

    it("gives admins no button on their own row", async () => {
        render(<Users_table users={filter_users(await list_users(), no_filter)} current_user_id="u_admin" />);

        const own_row = screen.getByText("(you)").closest("tr")!;
        expect(own_row.textContent).toContain("System Administrator");
        expect(within(own_row).queryByRole("button")).toBeNull();
    });
});
