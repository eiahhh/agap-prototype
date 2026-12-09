// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";

// In Next.js the proxy, route handlers and pages can each load their own copy of a module.
// vi.resetModules() reproduces that: every import after it gets a fresh copy, like a separate runtime.
async function fresh<T>(path: string): Promise<T> {
    vi.resetModules();
    return (await import(path)) as T;
}

async function visit_as(user_id: string, role: string, pathname: string) {
    const { proxy } = await fresh<typeof import("@/proxy")>("@/proxy");
    const request = new NextRequest(new URL(pathname, "http://localhost:3000"));
    request.cookies.set(session_cookie_name, await sign_session({ user_id, role, expires_at: Date.now() + 60_000 } as never));
    return proxy(request);
}

afterEach(async () => {
    const users = await fresh<typeof import("@/lib/auth/demo_users")>("@/lib/auth/demo_users");
    users.reset_users();
    const permissions = await fresh<typeof import("@/lib/auth/permissions")>("@/lib/auth/permissions");
    permissions.reset_permissions();
    const activity = await fresh<typeof import("@/lib/admin/system_activity")>("@/lib/admin/system_activity");
    activity.clear_system_activity();
});

describe("shared stores: users", () => {
    it("lets the proxy see an account added and approved in another copy of the module", async () => {
        const users = await fresh<typeof import("@/lib/auth/demo_users")>("@/lib/auth/demo_users");
        const user = users.add_user({ name: "New Officer", email: "new@cdrrmo.gov.ph", role: "cdrrmo", employee_id: "CDRRMO-0099", password: "NewUser@2026" });
        users.change_user_status(user!, "active");

        const response = await visit_as(user!.id, "cdrrmo", "/dashboard");

        expect(response.headers.get("location")).toBeNull();
    });
});

describe("shared stores: permissions", () => {
    it("lets the proxy enforce a permission saved in another copy of the module", async () => {
        const permissions = await fresh<typeof import("@/lib/auth/permissions")>("@/lib/auth/permissions");
        const matrix = permissions.get_permissions();
        permissions.save_permissions({ ...matrix, it_staff: [...matrix.it_staff, "records.export"] });

        const response = await visit_as("u_it", "it_staff", "/dashboard/records");

        expect(response.headers.get("location")).toBeNull();
    });
});

describe("shared stores: system activity", () => {
    it("shows an entry recorded by a route handler's copy of the module on the activity page's copy", async () => {
        const route_copy = await fresh<typeof import("@/lib/admin/system_activity")>("@/lib/admin/system_activity");
        route_copy.record_activity({ kind: "records_exported", actor: "System Administrator", actor_id: "u_admin", detail: "Weather reports archive" });

        const page_copy = await fresh<typeof import("@/lib/admin/system_activity")>("@/lib/admin/system_activity");

        expect(page_copy.list_all_activity().map((entry) => entry.kind)).toEqual(["records_exported"]);
    });
});
