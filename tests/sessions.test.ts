// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookie_jar, redirect_mock, request_headers } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), request_headers: new Headers() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api, headers: async () => request_headers }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));

import { NextRequest } from "next/server";
import { login, logout } from "@/app/login/actions";
import { clear_system_activity } from "@/lib/admin/system_activity";
import { reset_lockouts } from "@/lib/auth/lockout";
import { close_session, device_from_user_agent, list_open_sessions, reset_sessions, touch_session } from "@/lib/auth/sessions";
import { session_cookie_name, verify_session } from "@/lib/auth/session_token";
import { proxy } from "@/proxy";
import { make_form_data } from "./helpers/mock_next";

const chrome_windows =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

beforeEach(() => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    request_headers.set("user-agent", chrome_windows);
    request_headers.set("x-forwarded-for", "112.205.14.9");
});

afterEach(() => {
    reset_sessions();
    reset_lockouts();
    clear_system_activity();
});

async function sign_in_as_it_staff() {
    await expect(login({}, make_form_data({ email: "it@cdrrmo.gov.ph", password: "ItStaff@2026" }))).rejects.toThrow("NEXT_REDIRECT:/dashboard");
    return cookie_jar.store.get(session_cookie_name)!.value;
}

async function open_dashboard(cookie: string) {
    const request = new NextRequest(new URL("/dashboard", "http://localhost:3000"));
    request.cookies.set(session_cookie_name, cookie);
    const response = await proxy(request);
    return response.headers.get("location");
}

describe("sessions: device names", () => {
    it.each([
        [chrome_windows, "Chrome · Windows"],
        ["Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox · Linux"],
        ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "Safari · iPhone"],
        ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0", "Edge · Windows"],
        ["Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", "Chrome · Android"],
        ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", "Safari · macOS"],
        ["", "Unknown device"],
    ])("names %j as %s", (user_agent, expected) => {
        expect(device_from_user_agent(user_agent)).toBe(expected);
    });
});

describe("sessions: sign-in and sign-out", () => {
    it("opens a session with the device and IP, and puts its id in the cookie", async () => {
        const cookie = await sign_in_as_it_staff();

        const [session] = list_open_sessions();
        expect(session).toMatchObject({ user_id: "u_it", device: "Chrome · Windows", ip: "112.205.14.9" });
        expect((await verify_session(cookie))?.session_id).toBe(session.id);
    });

    it("closes the session on sign-out", async () => {
        await sign_in_as_it_staff();
        await expect(logout()).rejects.toThrow("NEXT_REDIRECT:/login");

        expect(list_open_sessions()).toEqual([]);
    });

    it("signs a closed session out on its next request and clears the cookie", async () => {
        const cookie = await sign_in_as_it_staff();
        expect(await open_dashboard(cookie)).toBeNull();

        close_session(list_open_sessions()[0].id);

        const request = new NextRequest(new URL("/dashboard", "http://localhost:3000"));
        request.cookies.set(session_cookie_name, cookie);
        const response = await proxy(request);
        expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
        expect(response.cookies.get(session_cookie_name)?.value).toBe("");
    });

    it("updates last active when the user opens a page", async () => {
        const cookie = await sign_in_as_it_staff();
        const [session] = list_open_sessions();
        session.last_active_at = 0;

        await open_dashboard(cookie);

        expect(list_open_sessions()[0].last_active_at).toBeGreaterThan(0);
    });

    it("ignores a session that no longer exists", () => {
        touch_session("missing");
        expect(list_open_sessions()).toEqual([]);
    });
});
