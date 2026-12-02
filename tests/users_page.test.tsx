import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Users_table } from "@/components/admin/users_table";
import { create_user_account, deactivate_user } from "@/lib/admin/user_management";
import { filter_users, parse_user_filter, users_href, type user_filter } from "@/lib/admin/user_list";
import { list_users, reset_users } from "@/lib/auth/demo_users";
import { paginate } from "@/lib/cdrrmo/records";

const no_filter: user_filter = { q: "", role: null, status: null, page: 1 };

function names(filter: Partial<user_filter>) {
    return filter_users(list_users(), { ...no_filter, ...filter }).map((user) => user.name);
}

beforeEach(() => {
    reset_users();
});

afterEach(() => {
    cleanup();
});

describe("parse_user_filter", () => {
    it("reads valid values and ignores the rest", () => {
        expect(parse_user_filter({ q: "  ana ", role: "it_staff", status: "deactivated", page: "2" })).toEqual({
            q: "ana",
            role: "it_staff",
            status: "deactivated",
            page: 2,
        });
        expect(parse_user_filter({ role: "owner", status: "banned", page: "-1" })).toEqual(no_filter);
    });

    it("round-trips through the URL, leaving out defaults", () => {
        expect(users_href(no_filter)).toBe("/dashboard/users");
        const filter: user_filter = { q: "head", role: "cdrrmo", status: "active", page: 3 };
        const href = users_href(filter);

        expect(href).toBe("/dashboard/users?q=head&role=cdrrmo&status=active&page=3");
        expect(parse_user_filter(Object.fromEntries(new URL(href, "http://x").searchParams))).toEqual(filter);
    });
});

describe("filter_users", () => {
    it("lists everyone by name", () => {
        expect(names({})).toEqual(["CDRRMO Head", "CDRRMO Officer", "IT Staff", "System Administrator"]);
    });

    it("searches name, email and employee ID, ignoring case", () => {
        expect(names({ q: "head" })).toEqual(["CDRRMO Head"]);
        expect(names({ q: "ADMIN@" })).toEqual(["System Administrator"]);
        expect(names({ q: "cdrrmo-0004" })).toEqual(["IT Staff"]);
    });

    it("filters by role and status", () => {
        deactivate_user("u_cdrrmo_head", "u_admin");

        expect(names({ role: "cdrrmo" })).toEqual(["CDRRMO Head", "CDRRMO Officer"]);
        expect(names({ role: "cdrrmo", status: "active" })).toEqual(["CDRRMO Officer"]);
        expect(names({ status: "deactivated" })).toEqual(["CDRRMO Head"]);
    });

    it("pages through long lists, 10 at a time", () => {
        for (let index = 0; index < 11; index += 1) {
            create_user_account(
                { name: `Staff ${index}`, email: `staff${index}@cdrrmo.gov.ph`, role: "it_staff", employee_id: "CDRRMO-0200", password: "SafePass123" },
                "u_admin",
            );
        }
        const all = filter_users(list_users(), no_filter);

        expect(paginate(all, 1, 10).rows).toHaveLength(10);
        expect(paginate(all, 2, 10)).toMatchObject({ page: 2, pages: 2 });
        expect(paginate(all, 2, 10).rows).toHaveLength(5);
    });
});

describe("Users_table", () => {
    it("shows each user's role, employee ID and status, and marks the viewer", () => {
        deactivate_user("u_it", "u_admin");
        render(<Users_table users={filter_users(list_users(), no_filter)} current_user_id="u_admin" />);

        const rows = screen.getAllByRole("row").slice(1);
        expect(rows).toHaveLength(4);
        const it_row = rows.find((row) => row.textContent!.includes("it@cdrrmo.gov.ph"))!;
        expect(within(it_row).getByText("Deactivated")).toBeTruthy();
        expect(within(it_row).getByText("CDRRMO-0004")).toBeTruthy();
        expect(screen.getByText("(you)").closest("tr")!.textContent).toContain("System Administrator");
    });
});
