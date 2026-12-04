import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ redirect: vi.fn(), useRouter: () => ({ refresh: () => {} }) }));

import { Super_admin_view } from "@/components/dashboard/super_admin_view";
import { clear_system_activity, record_sign_in } from "@/lib/admin/system_activity";
import {
    clear_account_requests,
    list_account_requests,
    review_account_request,
    submit_account_request,
} from "@/lib/auth/account_requests";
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

describe("admin dashboard: recent requests and activity", () => {
    it("lists the latest account requests with their status, newest first", async () => {
        await request_account("Ana Reyes", "ana.reyes@cdrrmo.gov.ph");
        await request_account("Ben Santos", "ben.santos@cdrrmo.gov.ph");
        review_account_request(list_account_requests()[0].id, "rejected", "u_admin");

        render(<Super_admin_view user={admin} />);

        const recent = screen.getByRole("region", { name: "Recent account requests" });
        const rows = within(recent).getAllByRole("listitem");
        expect(rows.map((row) => row.textContent)).toEqual([
            expect.stringMatching(/^Ben Santos.*Pending$/),
            expect.stringMatching(/^Ana Reyes.*Rejected$/),
        ]);
    });

    it("shows only the 5 latest requests", async () => {
        for (let index = 0; index < 7; index += 1) {
            await request_account(`Person ${index}`, `person${index}@cdrrmo.gov.ph`);
        }

        render(<Super_admin_view user={admin} />);

        const recent = screen.getByRole("region", { name: "Recent account requests" });
        expect(within(recent).getAllByRole("listitem")).toHaveLength(5);
        expect(within(recent).queryByText("Person 0")).toBeNull();
    });

    it("lists recent system activity", async () => {
        await request_account("Ana Reyes", "ana.reyes@cdrrmo.gov.ph");
        review_account_request(list_account_requests()[0].id, "approved", "u_admin");

        render(<Super_admin_view user={admin} />);

        const activity = screen.getByRole("region", { name: "Recent system activity" });
        const rows = within(activity).getAllByRole("listitem");
        expect(rows[0].textContent).toContain("System Administrator");
        expect(rows[0].textContent).toContain("Approved an account · Ana Reyes");
        expect(rows[1].textContent).toContain("Requested an account · IT Staff");
    });

    it("shows empty states on a new portal", () => {
        render(<Super_admin_view user={admin} />);

        expect(screen.getByText("No account requests yet.")).toBeTruthy();
        expect(screen.getByText("No activity yet.")).toBeTruthy();
    });
});

describe("admin dashboard: quick links", () => {
    it("links to the built pages and marks unbuilt ones as coming soon", () => {
        render(<Super_admin_view user={admin} />);

        const links = screen.getByRole("region", { name: "Quick links" });
        expect(within(links).getByRole("link", { name: /Account requests/ }).getAttribute("href")).toBe("/dashboard/requests");
        expect(within(links).getByRole("link", { name: /^Records/ }).getAttribute("href")).toBe("/dashboard/records");
        expect(within(links).getByRole("link", { name: /User management/ }).getAttribute("href")).toBe("/dashboard/users");
        for (const label of ["Roles & permissions"]) {
            expect(within(links).queryByRole("link", { name: new RegExp(label) })).toBeNull();
            expect(within(links).getByText(label).closest("li")!.textContent).toContain("Coming soon");
        }
    });
});
