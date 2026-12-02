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

import { deactivate_user_action, reactivate_user_action, reset_password_action } from "@/app/dashboard/users/actions";
import { find_user_by_credentials, find_user_by_id, reset_users, type user_role } from "@/lib/auth/demo_users";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

beforeEach(() => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
    reset_users();
});

describe("account actions: Super Admin", () => {
    beforeEach(async () => {
        await sign_in_as("u_admin", "super_admin");
    });

    it("deactivates and reactivates an account", async () => {
        expect(await deactivate_user_action("u_it")).toEqual({
            notice: "Account deactivated. They can't sign in until it is reactivated.",
        });
        expect(find_user_by_id("u_it")!.status).toBe("deactivated");

        expect(await reactivate_user_action("u_it")).toEqual({ notice: "Account reactivated. They can sign in again." });
        expect(find_user_by_id("u_it")!.status).toBe("active");
        expect(refresh_mock).toHaveBeenCalledTimes(2);
    });

    it("explains why an admin can't deactivate themselves", async () => {
        expect(await deactivate_user_action("u_admin")).toEqual({
            error: "You can't deactivate your own account or change your own role.",
        });
        expect(find_user_by_id("u_admin")!.status).toBe("active");
        expect(refresh_mock).not.toHaveBeenCalled();
    });

    it("returns a working temporary password once", async () => {
        const state = await reset_password_action("u_it");

        expect(state.temporary_password).toMatch(/^.{12}$/);
        expect(find_user_by_credentials("it@cdrrmo.gov.ph", state.temporary_password!)?.id).toBe("u_it");
    });

    it("reports an account that no longer exists", async () => {
        expect(await reset_password_action("u_missing")).toEqual({ error: "This account no longer exists." });
    });
});

describe("account actions: role checks", () => {
    it.each([
        ["u_cdrrmo", "cdrrmo"],
        ["u_it", "it_staff"],
    ] as const)("sends %s to /unauthorized without changing anything", async (user_id, role) => {
        await sign_in_as(user_id, role);

        await expect(deactivate_user_action("u_cdrrmo_head")).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        await expect(reset_password_action("u_cdrrmo_head")).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        expect(find_user_by_id("u_cdrrmo_head")!.status).toBe("active");
        expect(find_user_by_credentials("head@cdrrmo.gov.ph", "Head@2026")).not.toBeNull();
    });

    it("sends signed-out visitors to /login", async () => {
        await expect(reactivate_user_action("u_it")).rejects.toThrow("NEXT_REDIRECT:/login");
    });

    it("stops a deactivated Super Admin's open session from acting", async () => {
        await sign_in_as("u_admin", "super_admin");
        const { create_user_account, deactivate_user } = await import("@/lib/admin/user_management");
        const second = create_user_account(
            { name: "Second Admin", email: "second@cdrrmo.gov.ph", role: "super_admin", employee_id: "CDRRMO-0300", password: "SafePass123" },
            "u_admin",
        );
        if (!second.ok) throw new Error("setup failed");
        deactivate_user("u_admin", second.value.id);

        await expect(deactivate_user_action("u_it")).rejects.toThrow("NEXT_REDIRECT:/login");
        expect(find_user_by_id("u_it")!.status).toBe("active");
    });
});
