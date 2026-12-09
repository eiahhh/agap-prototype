// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { is_page_visit, list_page_views, record_page_view, repeat_window_ms } from "@/lib/it/page_views";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";

const now = Date.UTC(2026, 11, 4, 2, 0);

async function visit(pathname: string, headers: Record<string, string> = {}, signed_in = true) {
    const request = new NextRequest(new URL(pathname, "http://localhost:3000"), { headers });
    if (signed_in) {
        const token = await sign_session({ user_id: "u_it", role: "it_staff", expires_at: Date.now() + 60_000 });
        request.cookies.set(session_cookie_name, token);
    }
    return proxy(request);
}

beforeEach(async () => {
});

describe("page views", () => {
    it("records a visit with who opened which page", async () => {
        await record_page_view("u_it", "/dashboard/monitoring", now);

        expect(await list_page_views()).toEqual([{ id: 1, at: now, user_id: "u_it", path: "/dashboard/monitoring" }]);
    });

    it("counts reopening the same page within 5 minutes as one visit", async () => {
        expect(await record_page_view("u_it", "/dashboard/monitoring", now)).toBe(true);
        expect(await record_page_view("u_it", "/dashboard/monitoring", now + 60_000)).toBe(false);
        expect(await record_page_view("u_it", "/dashboard/monitoring", now + repeat_window_ms + 1)).toBe(true);
    });

    it("records going back to a page after visiting another", async () => {
        await record_page_view("u_it", "/dashboard", now);
        await record_page_view("u_it", "/dashboard/weather", now + 1_000);
        await record_page_view("u_it", "/dashboard", now + 2_000);

        expect((await list_page_views()).map((view) => view.path)).toEqual(["/dashboard", "/dashboard/weather", "/dashboard"]);
    });

    it("keeps each user's visits apart", async () => {
        await record_page_view("u_it", "/dashboard", now);
        await record_page_view("u_admin", "/dashboard", now + 1_000);

        expect(await list_page_views()).toHaveLength(2);
    });

    it.each([
        ["GET", {}, true],
        ["POST", {}, false],
        ["GET", { "next-router-prefetch": "1" }, false],
        ["GET", { "next-router-segment-prefetch": "/_tree" }, false],
        ["GET", { "next-action": "abc" }, false],
        ["GET", { "sec-purpose": "prefetch" }, false],
    ] as const)("treats %s with %o as a visit: %s", (method, headers, expected) => {
        expect(is_page_visit(method, new Headers(headers))).toBe(expected);
    });
});

describe("page views: proxy", () => {
    it("records signed-in visits to protected pages", async () => {
        await visit("/dashboard/monitoring");

        expect((await list_page_views()).map((view) => [view.user_id, view.path])).toEqual([["u_it", "/dashboard/monitoring"]]);
    });

    it("skips prefetches, guest pages, signed-out visitors and pages the role can't open", async () => {
        await visit("/dashboard/monitoring", { "next-router-prefetch": "1" });
        await visit("/forgot-password", {}, false);
        await visit("/dashboard", {}, false);
        await visit("/dashboard/users"); // IT Staff are sent to /unauthorized

        expect(await list_page_views()).toEqual([]);
    });
});
