// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar, redirect_mock, refresh_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    const { vi } = await import("vitest");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), refresh_mock: vi.fn() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));
vi.mock("next/cache", () => ({ refresh: refresh_mock }));

import { NextRequest } from "next/server";
import { GET as download_records } from "@/app/dashboard/records/export/route";
import { save_permissions_action } from "@/app/dashboard/roles/actions";
import { list_recent_activity, clear_system_activity } from "@/lib/admin/system_activity";
import { require_permission } from "@/lib/auth/current_user";
import type { user_role } from "@/lib/auth/demo_users";
import { default_permissions, get_permissions, has_permission, reset_permissions } from "@/lib/auth/permissions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { proxy } from "@/proxy";

const accounts = {
    cdrrmo: "u_cdrrmo",
    super_admin: "u_admin",
    it_staff: "u_it",
} as const;

async function sign_in_as(role: user_role) {
    const token = await sign_session({ user_id: accounts[role], role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
    return token;
}

// Runs the real proxy; returns where it redirects to, or null when the page may open.
async function visit(pathname: string, role: user_role) {
    const request = new NextRequest(new URL(pathname, "http://localhost:3000"));
    request.cookies.set(session_cookie_name, await sign_in_as(role));
    const location = (await proxy(request)).headers.get("location");
    return location ? new URL(location).pathname : null;
}

function save(matrix: Record<string, readonly string[]>) {
    return save_permissions_action(JSON.stringify(matrix));
}

beforeEach(() => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
    reset_permissions();
    clear_system_activity();
});

describe("save_permissions_action", () => {
    it("saves the matrix, logs it and refreshes the page", async () => {
        await sign_in_as("super_admin");

        const result = await save({ ...default_permissions, it_staff: [...default_permissions.it_staff, "records.export"] });

        expect(result.saved?.it_staff).toContain("records.export");
        expect(has_permission("it_staff", "records.export")).toBe(true);
        expect(list_recent_activity(1)[0]).toMatchObject({ kind: "permissions_updated", actor: "System Administrator" });
        expect(refresh_mock).toHaveBeenCalled();
    });

    it("keeps user and role management on for the Super Admin", async () => {
        await sign_in_as("super_admin");

        const result = await save({ ...default_permissions, super_admin: [] });

        expect(result.saved?.super_admin).toEqual(["users.manage", "roles.manage"]);
    });

    it.each([
        ["not JSON", "{oops"],
        ["an unknown role", JSON.stringify({ ...default_permissions, owner: [] })],
        ["a missing role", JSON.stringify({ cdrrmo: [], super_admin: [] })],
        ["a non-list", JSON.stringify({ ...default_permissions, cdrrmo: "everything" })],
    ])("refuses %s without changing anything", async (_label, body) => {
        await sign_in_as("super_admin");

        expect(await save_permissions_action(body)).toEqual({ error: "The changes couldn't be read. Reload the page and try again." });
        expect(get_permissions()).toEqual(default_permissions);
    });

    it.each(["cdrrmo", "it_staff"] as const)("sends %s to /unauthorized without saving", async (role) => {
        await sign_in_as(role);

        await expect(save({ ...default_permissions, [role]: ["roles.manage"] })).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        expect(get_permissions()).toEqual(default_permissions);
    });

    it("lets another role save once it is given the roles permission", async () => {
        await sign_in_as("super_admin");
        await save({ ...default_permissions, it_staff: [...default_permissions.it_staff, "roles.manage"] });

        await sign_in_as("it_staff");
        expect((await save(default_permissions)).saved).toEqual(default_permissions);
    });
});

describe("a saved permission change blocks or allows access", () => {
    it("allows IT Staff into records once records export is turned on", async () => {
        expect(await visit("/dashboard/records", "it_staff")).toBe("/unauthorized");
        await sign_in_as("it_staff");
        expect((await download_records(new NextRequest("http://localhost:3000/dashboard/records/export"))).status).toBe(403);

        await sign_in_as("super_admin");
        await save({ ...default_permissions, it_staff: [...default_permissions.it_staff, "records.export"] });

        expect(await visit("/dashboard/records", "it_staff")).toBeNull();
        await sign_in_as("it_staff");
        expect((await download_records(new NextRequest("http://localhost:3000/dashboard/records/export"))).status).toBe(200);
        await expect(require_permission("records.export")).resolves.toMatchObject({ id: "u_it" });
    });

    it("blocks CDRRMO personnel from drafting once drafting is turned off", async () => {
        expect(await visit("/dashboard/advisories/new", "cdrrmo")).toBeNull();

        await sign_in_as("super_admin");
        await save({ ...default_permissions, cdrrmo: default_permissions.cdrrmo.filter((key) => key !== "announcements.draft") });

        expect(await visit("/dashboard/advisories/new", "cdrrmo")).toBe("/unauthorized");
        expect(await visit("/dashboard/announcements", "cdrrmo")).toBe("/unauthorized");
        await sign_in_as("cdrrmo");
        await expect(require_permission("announcements.draft")).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        // Other permissions are untouched.
        expect(await visit("/dashboard/reviews", "cdrrmo")).toBeNull();
    });

    it("blocks every role from the weather page once it is turned off for all", async () => {
        await sign_in_as("super_admin");
        await save({
            cdrrmo: default_permissions.cdrrmo.filter((key) => key !== "weather.view"),
            super_admin: default_permissions.super_admin.filter((key) => key !== "weather.view"),
            it_staff: default_permissions.it_staff.filter((key) => key !== "weather.view"),
        });

        for (const role of ["cdrrmo", "super_admin", "it_staff"] as const) {
            expect(await visit("/dashboard/weather", role)).toBe("/unauthorized");
        }
    });

    it("never locks the Super Admin out of users and roles", async () => {
        await sign_in_as("super_admin");
        await save({ cdrrmo: [], super_admin: [], it_staff: [] });

        expect(await visit("/dashboard/roles", "super_admin")).toBeNull();
        expect(await visit("/dashboard/users", "super_admin")).toBeNull();
        expect(await visit("/dashboard", "cdrrmo")).toBeNull();
    });
});
