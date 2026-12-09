// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar } = await vi.hoisted(async () => {
    const { create_cookie_jar } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));

import { NextRequest } from "next/server";
import { GET } from "@/app/dashboard/logs/export/route";
import { clear_system_activity, list_all_activity, record_activity } from "@/lib/admin/system_activity";
import type { user_role } from "@/lib/auth/demo_users";
import { reset_permissions, save_permissions, default_permissions } from "@/lib/auth/permissions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { paginate } from "@/lib/cdrrmo/records";
import { clear_page_views, record_page_view } from "@/lib/it/page_views";
import { list_user_logs, user_logs_per_page, user_logs_to_csv } from "@/lib/it/user_logs";

// 10:00 AM Manila on Dec 4.
const now = Date.UTC(2026, 11, 4, 2, 0);

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

function download(query = "") {
    return GET(new NextRequest(new URL(`/dashboard/logs/export${query}`, "http://localhost:3000")));
}

function csv_lines(text: string): string[] {
    return text.replace(/^﻿/, "").trimEnd().split("\r\n");
}

beforeEach(() => {
    clear_system_activity();
    clear_page_views();
    reset_permissions();
    cookie_jar.store.clear();
    record_activity({ kind: "signed_in", actor: "IT Staff", actor_id: "u_it" }, now - 60_000);
    record_page_view("u_it", "/dashboard/monitoring", now - 30_000);
    record_activity({ kind: "sign_in_failed", actor: "ghost@example.com" }, now - 10_000);
});

describe("user logs: CSV", () => {
    it("writes one row per entry with a header, in Manila time", () => {
        const lines = csv_lines(user_logs_to_csv(list_user_logs()));

        expect(lines[0]).toBe("Time (Manila),Event,User,Email,Role,Details,Link");
        expect(lines[1]).toBe("2026-12-04 09:59:50,Failed sign-in,ghost@example.com,ghost@example.com,No account,No account with this email,/dashboard/activity/2");
        expect(lines[2]).toBe(
            "2026-12-04 09:59:30,Page visit,IT Staff,it@cdrrmo.gov.ph,IT Staff,Opened System monitoring · /dashboard/monitoring,/dashboard/monitoring",
        );
        expect(lines).toHaveLength(4);
    });

    it("starts with a byte order mark so Excel reads it as UTF-8", () => {
        expect(user_logs_to_csv([]).startsWith("﻿")).toBe(true);
    });
});

describe("user logs: export route", () => {
    it("downloads the filtered logs for IT Staff and logs the export", async () => {
        await sign_in_as("u_it", "it_staff");

        const response = await download("?action=page_view&page=3");

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
        expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="agap-user-logs-\d{4}-\d{2}-\d{2}\.csv"$/);
        const lines = csv_lines(await response.text());
        expect(lines).toHaveLength(2); // header + the one page visit, ignoring the page number
        expect(lines[1]).toContain("Page visit");
        expect(list_all_activity().at(-1)).toMatchObject({ kind: "records_exported", actor_id: "u_it", detail: "User logs · 1 rows" });
    });

    it("lets the Super Admin download too", async () => {
        await sign_in_as("u_admin", "super_admin");

        expect((await download()).status).toBe(200);
    });

    it("refuses CDRRMO personnel", async () => {
        await sign_in_as("u_cdrrmo", "cdrrmo");

        const response = await download();
        expect(response.status).toBe(403);
        expect(list_all_activity().some((entry) => entry.kind === "records_exported")).toBe(false);
    });

    it("refuses IT Staff once the logs permission is taken away", async () => {
        save_permissions({ ...default_permissions, it_staff: ["weather.view", "system.health"] });
        await sign_in_as("u_it", "it_staff");

        expect((await download()).status).toBe(403);
    });

    it("refuses signed-out visitors", async () => {
        expect((await download()).status).toBe(401);
    });
});

describe("user logs: paging", () => {
    it("shows 25 entries a page and keeps the last page in range", () => {
        for (let i = 0; i < 60; i += 1) record_page_view("u_it", `/dashboard/page-${i}`, now + i);
        const entries = list_user_logs();

        expect(user_logs_per_page).toBe(25);
        expect(paginate(entries, 1, user_logs_per_page)).toMatchObject({ page: 1, pages: 3 });
        expect(paginate(entries, 3, user_logs_per_page).rows).toHaveLength(13);
        expect(paginate(entries, 9, user_logs_per_page).page).toBe(3);
    });
});

describe("user logs: browser bundle", () => {
    // The filter form runs in the browser. Importing account or log data there would ship it (and the
    // demo passwords) to every visitor, and broke the page once by pulling in server-only crypto.
    it("keeps the filter form free of server data imports", async () => {
        const { readFile } = await import("node:fs/promises");
        for (const file of ["components/it/user_log_filters.tsx", "lib/it/user_log_filter.ts"]) {
            const value_imports = (await readFile(file, "utf8"))
                .split("\n")
                .filter((line) => line.startsWith("import ") && !line.startsWith("import type "))
                .join("\n");
            expect(value_imports).not.toMatch(/demo_users|system_activity|page_views|lib\/it\/user_logs"/);
        }
    });
});
