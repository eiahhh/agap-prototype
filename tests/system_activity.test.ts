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
import {
    clear_system_activity,
    count_signed_in_users,
    list_recent_activity,
    record_activity,
    record_sign_in,
} from "@/lib/admin/system_activity";
import { clear_account_requests, list_account_requests, review_account_request, submit_account_request } from "@/lib/auth/account_requests";
import { clear_password_reset_requests, submit_password_reset_request } from "@/lib/auth/password_reset_requests";
import { make_form_data } from "./helpers/mock_next";

beforeEach(() => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    clear_system_activity();
    clear_account_requests();
    clear_password_reset_requests();
});

async function sign_in_admin() {
    await expect(
        login({}, make_form_data({ email: "admin@cdrrmo.gov.ph", password: "Admin@2026" })),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
}

describe("system activity: sign-ins", () => {
    it("counts a user as signed in after login and not after logout", async () => {
        await sign_in_admin();
        expect(count_signed_in_users()).toBe(1);

        await expect(logout()).rejects.toThrow("NEXT_REDIRECT:/login");
        expect(count_signed_in_users()).toBe(0);
        expect(list_recent_activity(5).map((entry) => entry.kind)).toEqual(["signed_out", "signed_in"]);
    });

    it("records a failed login as a failed sign-in, without a session", async () => {
        await login({}, make_form_data({ email: "Admin@cdrrmo.gov.ph", password: "wrong" }));

        expect(count_signed_in_users()).toBe(0);
        expect(list_recent_activity(5)).toEqual([
            expect.objectContaining({ kind: "sign_in_failed", actor: "admin@cdrrmo.gov.ph" }),
        ]);
    });

    it("stops counting a session once it expires", () => {
        record_sign_in("u_admin", 1_000);

        expect(count_signed_in_users(999)).toBe(1);
        expect(count_signed_in_users(1_000)).toBe(0);
    });

    it("counts a user once even when they sign in twice", () => {
        record_sign_in("u_admin", 5_000);
        record_sign_in("u_admin", 3_000);

        expect(count_signed_in_users(4_000)).toBe(1);
    });
});

describe("system activity: account and password requests", () => {
    it("records account requests and their review", async () => {
        await submit_account_request({
            full_name: "Maria Cruz",
            email: "maria.cruz@cdrrmo.gov.ph",
            role: "cdrrmo",
            employee_id: "CDRRMO-0123",
            password: "SafePass123",
        });
        review_account_request(list_account_requests()[0].id, "approved", "u_admin");

        const [approved, requested] = list_recent_activity(5);
        expect(requested).toMatchObject({ kind: "account_requested", actor: "Maria Cruz", detail: "CDRRMO Personnel" });
        expect(approved).toMatchObject({ kind: "account_approved", actor: "System Administrator", detail: "Maria Cruz" });
    });

    it("records password reset requests", () => {
        submit_password_reset_request({ email: "it@cdrrmo.gov.ph", employee_id: "it-01" });

        expect(list_recent_activity(5)).toMatchObject([{ kind: "password_reset_requested", actor: "it@cdrrmo.gov.ph" }]);
    });

    it("lists the newest entries first, up to the limit", () => {
        record_activity({ kind: "signed_in", actor: "A" }, 1);
        record_activity({ kind: "signed_in", actor: "C" }, 3);
        record_activity({ kind: "signed_in", actor: "B" }, 2);

        expect(list_recent_activity(2).map((entry) => entry.actor)).toEqual(["C", "B"]);
    });
});
