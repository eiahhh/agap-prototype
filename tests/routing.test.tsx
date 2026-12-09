import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextRequest } from "next/server";
import not_found_page from "@/app/not-found";
import unauthorized_page from "@/app/unauthorized/page";
import type { user_role } from "@/lib/auth/demo_users";
import { allowed_roles_for } from "@/lib/auth/route_access";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { config, proxy } from "@/proxy";

const signed_in_as = {
    cdrrmo: { user_id: "u_cdrrmo", role: "cdrrmo" },
    super_admin: { user_id: "u_admin", role: "super_admin" },
    it_staff: { user_id: "u_it", role: "it_staff" } } as const;

async function visit(pathname: string, role?: user_role) {
    const request = new NextRequest(new URL(pathname, "http://localhost:3000"));
    if (role) {
        const token = await sign_session({ ...signed_in_as[role], expires_at: Date.now() + 60_000 });
        request.cookies.set(session_cookie_name, token);
    }
    const response = await proxy(request);
    const location = response.headers.get("location");
    return location ? new URL(location).pathname : null;
}

afterEach(async () => {
    cleanup();
});

describe("routing: signed out", () => {
    it.each(["/", "/dashboard", "/dashboard/requests"])("sends %s to /login", async (pathname) => {
        expect(await visit(pathname)).toBe("/login");
    });

    it.each(["/login", "/register", "/forgot-password", "/unauthorized"])("lets visitors open %s", async (pathname) => {
        expect(await visit(pathname)).toBeNull();
    });
});

describe("routing: signed in", () => {
    it.each(["cdrrmo", "super_admin", "it_staff"] as const)("sends %s from / to /dashboard", async (role) => {
        expect(await visit("/", role)).toBe("/dashboard");
    });

    it.each(["cdrrmo", "super_admin", "it_staff"] as const)("lets %s open /dashboard", async (role) => {
        expect(await visit("/dashboard", role)).toBeNull();
    });

    it("lets the Super Admin open /dashboard/requests", async () => {
        expect(await visit("/dashboard/requests", "super_admin")).toBeNull();
    });

    it.each(["/login", "/register", "/forgot-password"])("sends signed-in users from %s to /dashboard", async (pathname) => {
        expect(await visit(pathname, "cdrrmo")).toBe("/dashboard");
    });
});

describe("routing: wrong role", () => {
    it.each(["cdrrmo", "it_staff"] as const)("sends %s from /dashboard/requests to /unauthorized", async (role) => {
        expect(await visit("/dashboard/requests", role)).toBe("/unauthorized");
    });

    it.each(["super_admin", "it_staff"] as const)("sends %s from advisory editing to /unauthorized", async (role) => {
        expect(await visit("/dashboard/advisories/some-id/edit", role)).toBe("/unauthorized");
    });

    it.each(["super_admin", "it_staff"] as const)("sends %s from new advisory to /unauthorized", async (role) => {
        expect(await visit("/dashboard/advisories/new", role)).toBe("/unauthorized");
    });

    it("sends IT Staff from records to /unauthorized", async () => {
        expect(await visit("/dashboard/records", "it_staff")).toBe("/unauthorized");
    });

    it("lets the Super Admin open records and its export", async () => {
        expect(await visit("/dashboard/records", "super_admin")).toBeNull();
        expect(await visit("/dashboard/records/export", "super_admin")).toBeNull();
    });

    it.each(["super_admin", "it_staff"] as const)("sends %s from notifications to /unauthorized", async (role) => {
        expect(await visit("/dashboard/notifications", role)).toBe("/unauthorized");
    });

    it.each(["super_admin", "it_staff"] as const)("sends %s from reviews to /unauthorized", async (role) => {
        expect(await visit("/dashboard/reviews", role)).toBe("/unauthorized");
    });

    it.each(["super_admin", "it_staff"] as const)("sends %s from announcements to /unauthorized", async (role) => {
        expect(await visit("/dashboard/announcements", role)).toBe("/unauthorized");
    });

    it.each(["super_admin", "it_staff"] as const)("lets %s open the weather page (on for every role by default)", async (role) => {
        expect(await visit("/dashboard/weather", role)).toBeNull();
    });

    it.each(["/dashboard/advisories/new", "/dashboard/advisories/some-id/edit", "/dashboard/weather", "/dashboard/announcements", "/dashboard/reviews", "/dashboard/notifications", "/dashboard/records"])("lets CDRRMO personnel open %s", async (pathname) => {
        expect(await visit(pathname, "cdrrmo")).toBeNull();
    });

    it.each(["cdrrmo", "it_staff"] as const)("sends %s from user management to /unauthorized", async (role) => {
        expect(await visit("/dashboard/users", role)).toBe("/unauthorized");
        expect(await visit("/dashboard/users/u_it/edit", role)).toBe("/unauthorized");
    });

    it("lets the Super Admin open user management", async () => {
        expect(await visit("/dashboard/users", "super_admin")).toBeNull();
    });

    it("lets the Super Admin and IT Staff open system activity, but not CDRRMO personnel", async () => {
        expect(await visit("/dashboard/activity", "super_admin")).toBeNull();
        expect(await visit("/dashboard/activity/1", "it_staff")).toBeNull();
        expect(await visit("/dashboard/activity", "cdrrmo")).toBe("/unauthorized");
    });

    it("lets IT Staff and the Super Admin open system monitoring, but not CDRRMO personnel", async () => {
        expect(await visit("/dashboard/monitoring", "it_staff")).toBeNull();
        expect(await visit("/dashboard/monitoring", "super_admin")).toBeNull();
        expect(await visit("/dashboard/monitoring", "cdrrmo")).toBe("/unauthorized");
    });

    it("lets IT Staff and the Super Admin open user logs, but not CDRRMO personnel", async () => {
        expect(await visit("/dashboard/logs", "it_staff")).toBeNull();
        expect(await visit("/dashboard/logs?action=sign_in", "super_admin")).toBeNull();
        expect(await visit("/dashboard/logs", "cdrrmo")).toBe("/unauthorized");
    });

    it("lets IT Staff and the Super Admin open security logs, but not CDRRMO personnel or signed-out visitors", async () => {
        expect(await visit("/dashboard/security", "it_staff")).toBeNull();
        expect(await visit("/dashboard/security?severity=critical", "super_admin")).toBeNull();
        expect(await visit("/dashboard/security", "cdrrmo")).toBe("/unauthorized");
        expect(await visit("/dashboard/security")).toBe("/login");
    });

    it("lets only IT Staff open the maintenance page by default", async () => {
        expect(await visit("/dashboard/maintenance", "it_staff")).toBeNull();
        expect(await visit("/dashboard/maintenance", "super_admin")).toBe("/unauthorized");
        expect(await visit("/dashboard/maintenance", "cdrrmo")).toBe("/unauthorized");
        expect(await visit("/dashboard/maintenance")).toBe("/login");
    });

    it("lets IT Staff and the Super Admin open user access, but not CDRRMO personnel or signed-out visitors", async () => {
        expect(await visit("/dashboard/access", "it_staff")).toBeNull();
        expect(await visit("/dashboard/access?tab=sessions", "super_admin")).toBeNull();
        expect(await visit("/dashboard/access", "cdrrmo")).toBe("/unauthorized");
        expect(await visit("/dashboard/access")).toBe("/login");
    });

    it("also blocks pages nested under a restricted route", async () => {
        expect(await visit("/dashboard/requests/some-id", "cdrrmo")).toBe("/unauthorized");
    });
});

describe("route-to-role map", () => {
    it("uses the most specific route", async () => {
        expect(await allowed_roles_for("/dashboard/requests")).toEqual(["super_admin"]);
        expect(await allowed_roles_for("/dashboard")).toEqual(["cdrrmo", "super_admin", "it_staff"]);
    });

    it("only matches whole path segments", async () => {
        expect(await allowed_roles_for("/dashboardx")).toBeNull();
        expect(await allowed_roles_for("/dashboard/requests-archive")).toEqual(["cdrrmo", "super_admin", "it_staff"]);
    });

    it("treats public pages as open to everyone", async () => {
        expect(await allowed_roles_for("/login")).toBeNull();
        expect(await allowed_roles_for("/unauthorized")).toBeNull();
    });

    it("runs the proxy on / and the dashboard routes", async () => {
        expect(config.matcher).toEqual(expect.arrayContaining(["/", "/dashboard", "/dashboard/:path*"]));
    });
});

describe("error pages", () => {
    it("shows a 404 page with a link home", async () => {
        render(not_found_page());

        expect(screen.getByRole("heading", { name: "Page not found" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Go to home" }).getAttribute("href")).toBe("/");
    });

    it("shows an access denied page with a link back to the dashboard", async () => {
        render(unauthorized_page());

        expect(screen.getByRole("heading", { name: "Access denied" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to dashboard" }).getAttribute("href")).toBe("/dashboard");
    });
});
