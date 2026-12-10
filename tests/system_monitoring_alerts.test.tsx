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
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { reset_advisories } from "@/lib/cdrrmo/advisories";
import { memory_backup_storage, use_backup_storage } from "@/lib/it/backup_storage";
import { get_monitoring_overview } from "@/lib/it/service_checks";
import { create_backup } from "@/lib/it/backups";
import { record_server_error } from "@/lib/it/system_health";

const now = Date.UTC(2026, 11, 4, 2, 0);
const minute = 60_000;

// Deployed with no Blob store connected, which marks the backups service down.
function take_down_backups() {
    use_backup_storage(undefined);
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("BLOB_STORE_ID", "");
}

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

beforeEach(async () => {
    await reset_advisories(now);
    await create_backup("IT Staff", now - 60 * minute);
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
});

afterEach(async () => {
    cleanup();
    vi.unstubAllEnvs();
});

describe("system monitoring: alert banner", () => {
    it("shows a banner when a service is down", async () => {
        take_down_backups();

        render(<Down_banner overview={await get_monitoring_overview(now)} />);

        const banner = screen.getByRole("alert");
        expect(banner.textContent).toContain("Backups is down");
        expect(banner.textContent).toContain("Backup storage isn't set up");
        expect(banner.textContent).toMatch(/Checked at 10:00\sAM/);
    });

    it("shows no banner while every service is up, even if one is degraded", async () => {
        await record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

        render(<Down_banner overview={await get_monitoring_overview(now)} />);

        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("clears the banner once the service recovers", async () => {
        take_down_backups();
        const { rerender } = render(<Down_banner overview={await get_monitoring_overview(now)} />);
        expect(screen.getByRole("alert")).toBeTruthy();

        vi.unstubAllEnvs();
        use_backup_storage(memory_backup_storage());
        await create_backup("IT Staff", now);
        rerender(<Down_banner overview={await get_monitoring_overview(now + minute)} />);
        expect(screen.queryByRole("alert")).toBeNull();
    });

    it("adds a note for each degraded service", async () => {
        await record_server_error({ path: "/dashboard", message: "boom" }, now - minute);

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
