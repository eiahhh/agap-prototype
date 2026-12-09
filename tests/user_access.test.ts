// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookie_jar, redirect_mock, refresh_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    const { vi } = await import("vitest");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), refresh_mock: vi.fn() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api, headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));
vi.mock("next/cache", () => ({ refresh: refresh_mock }));

import {
    decide_access_request_action,
    lock_account_action,
    revoke_session_action,
    unlock_account_action } from "@/app/dashboard/access/actions";
import { login } from "@/app/login/actions";
import { list_all_activity } from "@/lib/admin/system_activity";
import { type user_role } from "@/lib/auth/demo_users";
import { locked_until } from "@/lib/auth/lockout";
import { get_permissions, save_permissions } from "@/lib/auth/permissions";
import { find_open_session, list_open_sessions, open_session } from "@/lib/auth/sessions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { access_level, list_access_requests, list_account_rows, list_session_rows } from "@/lib/it/user_access";
import { make_form_data } from "./helpers/mock_next";

const later = Date.now() + 3_600_000;

async function sign_in_as(user_id: string, role: user_role) {
    const session_id = await open_session({ user_id, user_agent: "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36", ip: "10.0.4.4", expires_at: later });
    cookie_jar.store.set(session_cookie_name, { value: await sign_session({ user_id, role, expires_at: later, session_id }) });
    return session_id;
}

async function other_session(user_id: string) {
    return await open_session({ user_id, user_agent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1", ip: "112.205.14.9", expires_at: later });
}

async function fail_sign_in(email: string, times: number) {
    for (let attempt = 0; attempt < times; attempt++) await login({}, make_form_data({ email, password: "wrong-password" }));
}

beforeEach(async () => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
});

afterEach(async () => {
});

describe("user access: force logout", () => {
    it("signs another user's session out and logs it", async () => {
        await sign_in_as("u_it", "it_staff");
        const target = await other_session("u_cdrrmo");

        expect(await revoke_session_action(target)).toEqual({ notice: "CDRRMO Officer was signed out of Safari · iPhone." });

        expect(await find_open_session(target)).toBeNull();
        expect(refresh_mock).toHaveBeenCalled();
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "session_revoked", actor_id: "u_it", detail: "CDRRMO Officer · Safari · iPhone" });
    });

    it("refuses to sign out the session in use, but allows the same user's other sessions", async () => {
        const mine = await sign_in_as("u_it", "it_staff");
        const my_phone = await other_session("u_it");

        expect(await revoke_session_action(mine)).toEqual({ error: "You can't sign out the session you're using. Use Sign out instead." });
        expect(await find_open_session(mine)).not.toBeNull();
        expect((await revoke_session_action(my_phone)).notice).toBeDefined();
    });

    it("reports a session that is already gone", async () => {
        await sign_in_as("u_it", "it_staff");
        expect(await revoke_session_action("missing")).toEqual({ error: "This session or account no longer exists." });
    });
});

describe("user access: lock and unlock", () => {
    it("locks an account until unlocked, signs it out everywhere and blocks sign-in", async () => {
        await sign_in_as("u_it", "it_staff");
        await other_session("u_cdrrmo");
        await other_session("u_cdrrmo");

        expect(await lock_account_action("u_cdrrmo")).toEqual({ notice: "CDRRMO Officer is locked and was signed out of 2 sessions." });
        expect((await list_open_sessions()).some((session) => session.user_id === "u_cdrrmo")).toBe(false);
        expect(await locked_until("cdrrmo@cdrrmo.gov.ph", Date.now() + 365 * 86_400_000)).not.toBeNull();

        const state = await login({}, make_form_data({ email: "cdrrmo@cdrrmo.gov.ph", password: "Cdrrmo@2026" }));
        expect(state.form_error).toBe("This account is locked. Contact IT Staff to unlock it.");

        expect(await unlock_account_action("u_cdrrmo")).toEqual({ notice: "CDRRMO Officer can sign in again." });
        await expect(login({}, make_form_data({ email: "cdrrmo@cdrrmo.gov.ph", password: "Cdrrmo@2026" }))).rejects.toThrow("NEXT_REDIRECT:/dashboard");
        expect((await list_all_activity()).map((entry) => entry.kind)).toEqual(expect.arrayContaining(["user_locked", "user_unlocked"]));
    });

    it("refuses to lock your own account, or a Super Admin unless you are one", async () => {
        await sign_in_as("u_it", "it_staff");
        expect(await lock_account_action("u_it")).toEqual({ error: "You can't lock your own account." });
        expect(await lock_account_action("u_admin")).toEqual({ error: "Only a Super Admin can lock a Super Admin account." });

        cookie_jar.store.clear();
        await sign_in_as("u_admin", "super_admin");
        expect((await lock_account_action("u_it")).notice).toBeDefined();
    });

    it("reports locking a locked account and unlocking an unlocked one", async () => {
        await sign_in_as("u_it", "it_staff");
        await lock_account_action("u_cdrrmo");

        expect(await lock_account_action("u_cdrrmo")).toEqual({ error: "This account is already in that state." });
        expect(await unlock_account_action("u_cdrrmo_head")).toEqual({ error: "This account is already in that state." });
    });

    it("requires the security logs permission and a signed-in user", async () => {
        await sign_in_as("u_cdrrmo", "cdrrmo");
        await expect(lock_account_action("u_cdrrmo_head")).rejects.toThrow("NEXT_REDIRECT:/unauthorized");

        cookie_jar.store.clear();
        await expect(revoke_session_action("any")).rejects.toThrow("NEXT_REDIRECT:/login");
        expect(await locked_until("head@cdrrmo.gov.ph")).toBeNull();
    });

    it("refuses IT Staff once the Super Admin takes the security logs permission away", async () => {
        await sign_in_as("u_it", "it_staff");
        const target = await other_session("u_cdrrmo");
        await save_permissions({ ...(await get_permissions()), it_staff: (await get_permissions()).it_staff.filter((key) => key !== "system.logs") });

        await expect(revoke_session_action(target)).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        await expect(decide_access_request_action(1, true)).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        expect(await find_open_session(target)).not.toBeNull();
    });
});

describe("user access: unlock requests", () => {
    it("turns a lockout into a pending request that Approve unlocks", async () => {
        await fail_sign_in("cdrrmo@cdrrmo.gov.ph", 3);
        await sign_in_as("u_it", "it_staff");

        const [request] = await list_access_requests();
        expect(request).toMatchObject({ user: { name: "CDRRMO Officer", role: "cdrrmo" }, reason: "Unlock account after repeated failed sign-ins", status: "pending" });

        expect((await decide_access_request_action(request.id, true)).notice).toBe("CDRRMO Officer can sign in again.");
        expect(await locked_until("cdrrmo@cdrrmo.gov.ph")).toBeNull();
        expect((await list_access_requests())[0].status).toBe("approved");
        expect(await decide_access_request_action(request.id, true)).toEqual({ error: "This account is already in that state." });
    });

    it("keeps the account locked until unlocked when the request is denied", async () => {
        await fail_sign_in("cdrrmo@cdrrmo.gov.ph", 3);
        await sign_in_as("u_it", "it_staff");
        const [request] = await list_access_requests();

        await decide_access_request_action(request.id, false);

        expect((await list_access_requests())[0].status).toBe("denied");
        expect(await locked_until("cdrrmo@cdrrmo.gov.ph", Date.now() + 365 * 86_400_000)).not.toBeNull();
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "unlock_denied", detail: "CDRRMO Officer" });
    });

    it("skips emails with no account and marks requests whose lock ran out as expired", async () => {
        await fail_sign_in("ghost@example.com", 3);
        await fail_sign_in("cdrrmo@cdrrmo.gov.ph", 3);

        expect((await list_access_requests()).map((request) => request.user.name)).toEqual(["CDRRMO Officer"]);
        expect((await list_access_requests(Date.now() + 16 * 60_000))[0].status).toBe("expired");
    });
});

describe("user access: sessions and accounts", () => {
    it("lists each session with the user's role, access level, device, masked IP and whether it is yours", async () => {
        const mine = await sign_in_as("u_it", "it_staff");
        await other_session("u_admin");

        const rows = await list_session_rows(mine);

        expect(rows.find((row) => row.is_current)).toMatchObject({ user: { name: "IT Staff", role_label: "IT Staff" }, access: "4 of 10 permissions", ip: "10.0.xx.xx" });
        expect(rows.find((row) => !row.is_current)).toMatchObject({ user: { initials: "SA", role_label: "Super Administrator" }, device: "Safari · iPhone", ip: "112.205.xx.xx" });
    });

    it("lists every active account with its access level, lock state and session count", async () => {
        await sign_in_as("u_it", "it_staff");
        await lock_account_action("u_cdrrmo");

        const rows = await list_account_rows();

        expect(rows.find((row) => row.id === "u_cdrrmo")).toMatchObject({ is_locked: true, sessions: 0, access: "5 of 10 permissions" });
        expect(rows.find((row) => row.id === "u_it")).toMatchObject({ is_locked: false, sessions: 1 });
    });

    it("describes the access level as permissions granted out of all", async () => {
        expect(await access_level("cdrrmo")).toBe("5 of 10 permissions");
        expect(await access_level("it_staff")).toBe("4 of 10 permissions");
    });
});
