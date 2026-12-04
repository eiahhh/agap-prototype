import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar, redirect_mock, refresh_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), refresh_mock: vi.fn() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));
vi.mock("next/cache", () => ({ refresh: refresh_mock }));

import { run_health_check } from "@/app/dashboard/monitoring/actions";
import { Degraded_notes, Down_banner } from "@/components/it/service_alerts";
import type { user_role } from "@/lib/auth/demo_users";
import { reset_permissions } from "@/lib/auth/permissions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { list_advisories, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { get_monitoring_overview, reset_service_checks } from "@/lib/it/service_checks";
import { record_server_error, reset_system_health } from "@/lib/it/system_health";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;

function fail_latest_sms() {
    const latest = (list_advisories() as advisory[])
        .filter((item) => item.status === "published")
        .sort((a, b) => (b.last_sent_at ?? b.published_at ?? 0) - (a.last_sent_at ?? a.published_at ?? 0))[0];
    latest.failed_channels = ["sms"];
}

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

beforeEach(() => {
    reset_system_health(now - 60 * minute);
    reset_advisories(now);
    reset_service_checks();
    reset_permissions();
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
});

afterEach(() => {
    cleanup();
});

describe("system monitoring: alert banner", () => {
    it("shows a banner when a service is down", async () => {
        fail_latest_sms();

        render(<Down_banner overview={await get_monitoring_overview(now)} />);

        const banner = screen.getByRole("alert");
        expect(banner.textContent).toContain("SMS notification service is down");
        expect(banner.textContent).toContain("The latest advisory's SMS blast failed");
        expect(banner.textContent).toMatch(/Checked at 10:00\sAM/);
    });

    it("shows no banner while every service is up, even if one is degraded", async () => {
        record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        render(<Down_banner overview={await get_monitoring_overview(now)} />);

        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("clears the banner once the service recovers", async () => {
        fail_latest_sms();
        const { rerender } = render(<Down_banner overview={await get_monitoring_overview(now)} />);
        expect(screen.getByRole("alert")).toBeTruthy();

        reset_advisories(now);
        rerender(<Down_banner overview={await get_monitoring_overview(now + minute)} />);
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("adds a note for each degraded service", async () => {
        record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        render(<Degraded_notes overview={await get_monitoring_overview(now)} />);

        expect(screen.getByText("Web server is degraded")).toBeTruthy();
        expect(screen.getByText(/1 server errors in the last hour/)).toBeTruthy();
    });
});

describe("system monitoring: run health check", () => {
    it("refreshes the page for IT Staff", async () => {
        await sign_in_as("u_it", "it_staff");

        await run_health_check();

        expect(refresh_mock).toHaveBeenCalledTimes(1);
    });

    it("refuses CDRRMO personnel", async () => {
        await sign_in_as("u_cdrrmo", "cdrrmo");

        await expect(run_health_check()).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        expect(refresh_mock).not.toHaveBeenCalled();
    });

    it("sends signed-out visitors to login", async () => {
        await expect(run_health_check()).rejects.toThrow("NEXT_REDIRECT:/login");
    });
});
