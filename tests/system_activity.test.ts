// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar, redirect_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));

import { login, logout } from "@/app/login/actions";
import { list_recent_activity, record_activity } from "@/lib/admin/system_activity";
import { count_signed_in_users, open_session } from "@/lib/auth/sessions";
import { list_account_requests, review_account_request, submit_account_request } from "@/lib/auth/account_requests";
import { submit_password_reset_request } from "@/lib/auth/password_reset_requests";
import { make_form_data } from "./helpers/mock_next";

beforeEach(async () => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
});

async function sign_in_admin() {
    await expect(
        login({}, make_form_data({ email: "admin@cdrrmo.gov.ph", password: "Admin@2026" })),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
}

describe("system activity: sign-ins", () => {
    it("counts a user as signed in after login and not after logout", async () => {
        await sign_in_admin();
        expect(await count_signed_in_users()).toBe(1);

        await expect(logout()).rejects.toThrow("NEXT_REDIRECT:/login");
        expect(await count_signed_in_users()).toBe(0);
        expect((await list_recent_activity(5)).map((entry) => entry.kind)).toEqual(["signed_out", "signed_in"]);
    });

    it("records a failed login as a failed sign-in, without a session", async () => {
        await login({}, make_form_data({ email: "Admin@cdrrmo.gov.ph", password: "wrong" }));

        expect(await count_signed_in_users()).toBe(0);
        expect(await list_recent_activity(5)).toEqual([
            expect.objectContaining({ kind: "sign_in_failed", actor: "admin@cdrrmo.gov.ph" }),
        ]);
    });

    it("stops counting a session once it expires", async () => {
        await open_session({ user_id: "u_admin", user_agent: "", ip: "unknown", expires_at: 1_000 }, 0);

        expect(await count_signed_in_users(999)).toBe(1);
        expect(await count_signed_in_users(1_000)).toBe(0);
    });

    it("counts a user once even when they sign in twice", async () => {
        await open_session({ user_id: "u_admin", user_agent: "", ip: "unknown", expires_at: 5_000 }, 0);
        await open_session({ user_id: "u_admin", user_agent: "", ip: "unknown", expires_at: 4_500 }, 0);

        expect(await count_signed_in_users(4_000)).toBe(1);
    });
});

describe("system activity: account and password requests", () => {
    it("records account requests and their review", async () => {
        await submit_account_request({
            full_name: "Maria Cruz",
            email: "maria.cruz@cdrrmo.gov.ph",
            role: "cdrrmo",
            employee_id: "CDRRMO-0123",
            password: "SafePass123" });
        await review_account_request((await list_account_requests())[0].id, "approved", "u_admin");

        const [approved, requested] = await list_recent_activity(5);
        expect(requested).toMatchObject({ kind: "account_requested", actor: "Maria Cruz", detail: "CDRRMO Personnel" });
        expect(approved).toMatchObject({ kind: "account_approved", actor: "System Administrator", detail: "Maria Cruz" });
    });

    it("records password reset requests", async () => {
        await submit_password_reset_request({ email: "it@cdrrmo.gov.ph", employee_id: "it-01" });

        expect(await list_recent_activity(5)).toMatchObject([{ kind: "password_reset_requested", actor: "it@cdrrmo.gov.ph" }]);
    });

    it("lists the newest entries first, up to the limit", async () => {
        await record_activity({ kind: "signed_in", actor: "A" }, 1);
        await record_activity({ kind: "signed_in", actor: "C" }, 3);
        await record_activity({ kind: "signed_in", actor: "B" }, 2);

        expect((await list_recent_activity(2)).map((entry) => entry.actor)).toEqual(["C", "B"]);
    });
});
