// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar } = await vi.hoisted(async () => {
    const { create_cookie_jar } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));

import { NextRequest } from "next/server";
import { GET } from "@/app/dashboard/records/archive/route";
import { record_activity } from "@/lib/admin/system_activity";
import type { user_role } from "@/lib/auth/demo_users";
import { default_permissions, save_permissions } from "@/lib/auth/permissions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { archive_per_page, weather_archive_days } from "@/lib/admin/archive";
import { get_weather_history } from "@/lib/weather/store";

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

function download(query = "") {
    return GET(new NextRequest(new URL(`/dashboard/records/archive${query}`, "http://localhost:3000")));
}

beforeEach(async () => {
    cookie_jar.store.clear();
});

describe("archive CSV export", () => {
    it("downloads the chosen tab with its filters", async () => {
        await sign_in_as("u_admin", "super_admin");
        await record_activity({ kind: "user_deactivated", actor: "System Administrator", detail: "Paolo Reyes" });
        await record_activity({ kind: "user_reactivated", actor: "System Administrator", detail: "Mariel Santos" });

        const response = await download("?tab=accounts&q=paolo");
        const lines = (await response.text()).replace(/^﻿/, "").trimEnd().split("\r\n");

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain("text/csv");
        expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="agap-accounts-\d{4}-\d{2}-\d{2}\.csv"$/);
        expect(lines).toHaveLength(2);
        expect(lines[1]).toMatch(/^ACC-0001,Paolo Reyes deactivated,System Administrator,/);
    });

    it("exports every matching row, not just one page", async () => {
        await sign_in_as("u_admin", "super_admin");

        const saved_days = (await get_weather_history(weather_archive_days)).length;
        const lines = (await (await download("?tab=weather")).text()).trimEnd().split("\r\n");
        expect(saved_days).toBeGreaterThan(archive_per_page); // more than one page
        expect(lines).toHaveLength(saved_days + 1); // header + every saved day
    });

    it("refuses signed-out visitors and roles without the records permission", async () => {
        expect((await download()).status).toBe(401);

        await sign_in_as("u_it", "it_staff");
        expect((await download()).status).toBe(403);

        await save_permissions({ ...default_permissions, it_staff: [...default_permissions.it_staff, "records.export"] });
        expect((await download()).status).toBe(200);
    });
});
