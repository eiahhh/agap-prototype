import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({ refresh: () => {} }) }));

import { Super_admin_view } from "@/components/dashboard/super_admin_view";
import { clear_system_activity, record_sign_in } from "@/lib/admin/system_activity";
import { clear_account_requests, submit_account_request } from "@/lib/auth/account_requests";
import { find_user_by_id } from "@/lib/auth/demo_users";
import { clear_password_reset_requests, submit_password_reset_request } from "@/lib/auth/password_reset_requests";

const admin = find_user_by_id("u_admin")!;

function summary_value(label: string): string {
    const term = screen.getByText(label, { selector: "dt" });
    return term.nextElementSibling!.textContent!;
}

async function request_account(full_name: string, email: string) {
    await submit_account_request({
        full_name,
        email,
        role: "it_staff",
        employee_id: "IT-0001",
        password: "SafePass123",
    });
}

beforeEach(() => {
    clear_system_activity();
    clear_account_requests();
    clear_password_reset_requests();
});

afterEach(() => {
    cleanup();
});

describe("admin dashboard: summary cards", () => {
    it("shows the portal totals", async () => {
        await request_account("Ana Reyes", "ana.reyes@cdrrmo.gov.ph");
        await request_account("Ben Santos", "ben.santos@cdrrmo.gov.ph");
        submit_password_reset_request({ email: "it@cdrrmo.gov.ph", employee_id: "IT-01" });
        record_sign_in("u_admin", Date.now() + 60_000);

        render(<Super_admin_view user={admin} />);

        expect(summary_value("Total users")).toBe("4");
        expect(summary_value("Pending account requests")).toBe("2");
        expect(summary_value("Signed in now")).toBe("1");
        expect(summary_value("Password reset requests")).toBe("1");
    });

    it("shows zeros on a quiet portal", () => {
        render(<Super_admin_view user={admin} />);

        expect(summary_value("Pending account requests")).toBe("0");
        expect(summary_value("Signed in now")).toBe("0");
        expect(screen.getByText("Nothing to review")).toBeTruthy();
    });

    it("links the pending requests card to the review page", () => {
        render(<Super_admin_view user={admin} />);

        const summary = screen.getByRole("region", { name: "Portal at a glance" });
        expect(within(summary).getByRole("link", { name: "Review account requests" }).getAttribute("href")).toBe(
            "/dashboard/requests",
        );
    });
});
