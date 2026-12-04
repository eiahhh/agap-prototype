import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar, redirect_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock, useRouter: () => ({ refresh: () => {} }) }));

import { Role_view } from "@/components/dashboard/role_view";
import { require_user } from "@/lib/auth/current_user";
import type { user_role } from "@/lib/auth/demo_users";
import { reset_permissions } from "@/lib/auth/permissions";
import { allowed_roles_for } from "@/lib/auth/route_access";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";

const it_staff_headings = ["System health", "Recent security alerts", "Failed sign-ins"];

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

// Same steps as the dashboard page: read the session, then pick the view for its role.
async function render_dashboard() {
    render(<Role_view user={await require_user()} />);
}

beforeEach(() => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    reset_permissions();
});

afterEach(() => {
    cleanup();
});

describe("IT Staff dashboard: only IT Staff can open it", () => {
    it("shows the IT Staff widgets to IT Staff", async () => {
        await sign_in_as("u_it", "it_staff");

        await render_dashboard();

        expect(screen.getByText("IT Staff", { selector: "p" })).toBeTruthy();
        for (const heading of it_staff_headings) {
            expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
        }
    });

    it.each([
        ["cdrrmo", "u_cdrrmo"],
        ["cdrrmo", "u_cdrrmo_head"],
        ["super_admin", "u_admin"],
    ] as const)("does not show the IT Staff widgets to %s (%s)", async (role, user_id) => {
        await sign_in_as(user_id, role);

        await render_dashboard();

        for (const heading of it_staff_headings) {
            expect(screen.queryByRole("heading", { name: heading })).toBeNull();
        }
        expect(screen.queryByText("Monitoring")).toBeNull();
        expect(screen.queryByText("Maintenance")).toBeNull();
    });

    it("does not let a session claim the IT Staff role for another account", async () => {
        // Validly signed, but u_cdrrmo is not IT Staff.
        await sign_in_as("u_cdrrmo", "it_staff");

        await expect(render_dashboard()).rejects.toThrow("NEXT_REDIRECT:/login");
    });

    it("sends signed-out visitors to login", async () => {
        await expect(render_dashboard()).rejects.toThrow("NEXT_REDIRECT:/login");
    });

    it("lets IT Staff open the activity log the Logs link points to", () => {
        expect(allowed_roles_for("/dashboard/activity")).toContain("it_staff");
    });
});
