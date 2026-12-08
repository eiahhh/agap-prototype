// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookie_jar, redirect_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api, headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));

import { NextRequest } from "next/server";
import { login } from "@/app/login/actions";
import { clear_system_activity } from "@/lib/admin/system_activity";
import type { user_role } from "@/lib/auth/demo_users";
import { get_permissions, reset_permissions, save_permissions } from "@/lib/auth/permissions";
import { reset_sessions } from "@/lib/auth/sessions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { get_maintenance, reset_maintenance, set_maintenance } from "@/lib/it/maintenance";
import { proxy } from "@/proxy";
import { make_form_data } from "./helpers/mock_next";

const accounts: Record<user_role, { user_id: string; email: string; password: string }> = {
    cdrrmo: { user_id: "u_cdrrmo", email: "cdrrmo@cdrrmo.gov.ph", password: "Cdrrmo@2026" },
    super_admin: { user_id: "u_admin", email: "admin@cdrrmo.gov.ph", password: "Admin@2026" },
    it_staff: { user_id: "u_it", email: "it@cdrrmo.gov.ph", password: "ItStaff@2026" },
};

// Where the proxy sends this visit, or null when it lets it through.
async function visit(pathname: string, role?: user_role) {
    const request = new NextRequest(new URL(pathname, "http://localhost:3000"));
    if (role) {
        const token = await sign_session({ user_id: accounts[role].user_id, role, expires_at: Date.now() + 60_000 });
        request.cookies.set(session_cookie_name, token);
    }
    const location = (await proxy(request)).headers.get("location");
    return location ? new URL(location).pathname : null;
}

beforeEach(() => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
});

afterEach(() => {
    reset_maintenance();
    reset_permissions();
    reset_sessions();
    clear_system_activity();
});

describe("maintenance mode: off", () => {
    it("leaves every route as usual and sends /maintenance back to the portal", async () => {
        expect(await visit("/dashboard/weather", "cdrrmo")).toBeNull();
        expect(await visit("/register")).toBeNull();
        expect(await visit("/maintenance", "cdrrmo")).toBe("/dashboard");
        expect(await visit("/maintenance")).toBe("/login");
    });
});

describe("maintenance mode: on", () => {
    beforeEach(() => set_maintenance(true, "Back at 3 AM.", "IT Staff"));

    it("sends signed-in CDRRMO personnel and Super Admins to the maintenance screen from any page", async () => {
        for (const path of ["/dashboard", "/dashboard/weather", "/dashboard/announcements/new", "/", "/login"]) {
            expect(await visit(path, "cdrrmo")).toBe("/maintenance");
        }
        expect(await visit("/dashboard/users", "super_admin")).toBe("/maintenance");
        expect(await visit("/dashboard/records/export", "super_admin")).toBe("/maintenance");
    });

    it("lets IT Staff keep working", async () => {
        expect(await visit("/dashboard", "it_staff")).toBeNull();
        expect(await visit("/dashboard/monitoring", "it_staff")).toBeNull();
        expect(await visit("/maintenance", "it_staff")).toBeNull();
    });

    it("keeps /login open for signed-out visitors so IT Staff can sign in, and closes the other guest pages", async () => {
        expect(await visit("/login")).toBeNull();
        expect(await visit("/dashboard")).toBe("/login");
        expect(await visit("/register")).toBe("/maintenance");
        expect(await visit("/forgot-password")).toBe("/maintenance");
        expect(await visit("/")).toBe("/maintenance");
        expect(await visit("/maintenance")).toBeNull();
    });

    it("lets only IT Staff sign in", async () => {
        const refused = await login({}, make_form_data({ email: accounts.cdrrmo.email, password: accounts.cdrrmo.password }));
        expect(refused.form_error).toBe("AGAP is under maintenance. Only IT Staff can sign in right now.");
        expect(cookie_jar.store.has(session_cookie_name)).toBe(false);

        await expect(login({}, make_form_data({ email: accounts.it_staff.email, password: accounts.it_staff.password }))).rejects.toThrow(
            "NEXT_REDIRECT:/dashboard",
        );
    });

    it("follows the permission, so a role granted Run maintenance tasks gets in too", async () => {
        save_permissions({ ...get_permissions(), super_admin: [...get_permissions().super_admin, "system.maintenance"] });

        expect(await visit("/dashboard/users", "super_admin")).toBeNull();
        expect(await visit("/dashboard", "cdrrmo")).toBe("/maintenance");
    });

    it("lets everyone back in once it is turned off", async () => {
        set_maintenance(false, "", "IT Staff");

        expect(await visit("/dashboard/weather", "cdrrmo")).toBeNull();
        expect(await visit("/maintenance", "cdrrmo")).toBe("/dashboard");
    });
});

describe("maintenance mode: message", () => {
    it("falls back to the default message when it is left empty", () => {
        set_maintenance(true, "   ", "IT Staff");
        expect(get_maintenance().message).toBe("AGAP is undergoing scheduled maintenance. Please check back shortly.");
    });
});
