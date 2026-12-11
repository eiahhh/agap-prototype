// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookie_jar, redirect_mock, request_headers } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), request_headers: new Headers() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api, headers: async () => request_headers }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));

import { NextRequest } from "next/server";
import { login } from "@/app/login/actions";
import { request_password_reset } from "@/app/forgot-password/actions";
import { list_all_activity } from "@/lib/admin/system_activity";
import { reset_user_password } from "@/lib/admin/user_management";
import { ip_from_headers } from "@/lib/auth/client_ip";
import { find_user_by_email } from "@/lib/auth/demo_users";
import { lockout_attempts, lockout_duration_ms, locked_until, record_failed_attempt } from "@/lib/auth/lockout";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { proxy } from "@/proxy";
import { make_form_data } from "./helpers/mock_next";

const admin = { email: "admin@cdrrmo.gov.ph", password: "Admin@2026" };

beforeEach(async () => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    request_headers.set("x-forwarded-for", "203.0.113.7, 10.0.0.1");
});

afterEach(async () => {
});

async function kinds() {
    return (await list_all_activity()).map((entry) => entry.kind);
}

async function fail_sign_in(email = admin.email) {
    return login({}, make_form_data({ email, password: "wrong-password" }));
}

describe("security logging: client IP", () => {
    it("uses the first x-forwarded-for entry, then x-real-ip, then unknown", async () => {
        expect(ip_from_headers(new Headers({ "x-forwarded-for": " 198.51.100.2 , 10.0.0.1" }))).toBe("198.51.100.2");
        expect(ip_from_headers(new Headers({ "x-real-ip": "198.51.100.3" }))).toBe("198.51.100.3");
        expect(ip_from_headers(new Headers())).toBe("unknown");
    });
});

describe("security logging: failed sign-ins and lockouts", () => {
    it("records each failed sign-in with the email and IP", async () => {
        await fail_sign_in();

        expect(await list_all_activity()).toEqual([
            expect.objectContaining({ kind: "sign_in_failed", actor: admin.email, ip: "203.0.113.7" }),
        ]);
    });

    it(`locks the account on failure ${lockout_attempts} and logs that attempt once, as the lockout`, async () => {
        for (let attempt = 1; attempt < lockout_attempts; attempt++) {
            expect((await fail_sign_in()).form_error).toBe("Incorrect email or password.");
        }
        const state = await fail_sign_in();

        expect(state.form_error).toMatch(/^Too many failed attempts\. Try again in 15 minutes\.$/);
        expect(await kinds()).toEqual([...Array(lockout_attempts - 1).fill("sign_in_failed"), "account_locked"]);
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "account_locked", actor: admin.email, ip: "203.0.113.7" });
    });

    it("refuses the right password while locked, and logs the blocked attempt", async () => {
        for (let attempt = 0; attempt < lockout_attempts; attempt++) await fail_sign_in();

        const state = await login({}, make_form_data(admin));

        expect(state.form_error).toMatch(/^Too many failed attempts/);
        expect(redirect_mock).not.toHaveBeenCalled();
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "sign_in_failed", detail: "Account is locked" });
    });

    it("forgets earlier failures after a successful sign-in", async () => {
        for (let attempt = 1; attempt < lockout_attempts; attempt++) await fail_sign_in();
        await expect(login({}, make_form_data(admin))).rejects.toThrow("NEXT_REDIRECT:/dashboard");

        expect((await fail_sign_in()).form_error).toBe("Incorrect email or password.");
        expect((await list_all_activity()).find((entry) => entry.kind === "signed_in")?.ip).toBe("203.0.113.7");
    });

    it("unlocks the account when an administrator resets its password", async () => {
        for (let attempt = 0; attempt < lockout_attempts; attempt++) await fail_sign_in("it@cdrrmo.gov.ph");
        expect(await locked_until("it@cdrrmo.gov.ph")).not.toBeNull();

        const it_staff = (await find_user_by_email("it@cdrrmo.gov.ph"))!;
        expect((await reset_user_password(it_staff.id, "u_admin")).ok).toBe(true);

        expect(await locked_until("it@cdrrmo.gov.ph")).toBeNull();
    });

    it("lifts the lock once it has run out", async () => {
        const start = 1_000_000;
        for (let attempt = 0; attempt < lockout_attempts; attempt++) await record_failed_attempt("x@cdrrmo.gov.ph", start);

        expect(await locked_until("x@cdrrmo.gov.ph", start + 1)).toBe(start + lockout_duration_ms);
        expect(await locked_until("x@cdrrmo.gov.ph", start + lockout_duration_ms)).toBeNull();
    });
});

describe("security logging: password reset requests", () => {
    it("records the request with the IP", async () => {
        await request_password_reset({}, make_form_data({ email: "officer@cdrrmo.gov.ph", employee_id: "CDRRMO-0042" }));

        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "password_reset_requested", ip: "203.0.113.7" });
    });
});

describe("security logging: unauthorized access", () => {
    async function visit(pathname: string, role: string, user_id: string, extra: Record<string, string> = {}) {
        const request = new NextRequest(new URL(pathname, "http://localhost:3000"), {
            headers: { "x-forwarded-for": "198.51.100.9", ...extra } });
        request.cookies.set(session_cookie_name, await sign_session({ user_id, role, expires_at: Date.now() + 60_000 } as never));
        return proxy(request);
    }

    it("logs a signed-in user sent to /unauthorized, with the page and IP", async () => {
        const response = await visit("/dashboard/users", "it_staff", "u_it");

        expect(response.headers.get("location")).toContain("/unauthorized");
        expect(await list_all_activity()).toEqual([
            expect.objectContaining({ kind: "unauthorized_access", actor_id: "u_it", ip: "198.51.100.9", detail: "/dashboard/users" }),
        ]);
    });

    it("ignores prefetches and pages the role can open", async () => {
        await visit("/dashboard/users", "it_staff", "u_it", { "next-router-prefetch": "1" });
        await visit("/dashboard/logs", "it_staff", "u_it");

        expect(await kinds()).not.toContain("unauthorized_access");
    });
});
