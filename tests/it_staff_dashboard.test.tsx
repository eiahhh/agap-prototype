import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { It_staff_view } from "@/components/dashboard/it_staff_view";
import { find_user_by_id } from "@/lib/auth/demo_users";

async function it_staff() {
    return (await find_user_by_id("u_it"))!;
}

afterEach(async () => {
    cleanup();
});

describe("IT Staff dashboard: quick links", () => {
    it("links Security Logs to the security logs page", async () => {
        render(await It_staff_view({ user: await it_staff() }));

        const links = screen.getByRole("region", { name: "Quick links" });
        expect(within(links).getByRole("link", { name: "Security Logs" }).getAttribute("href")).toBe("/dashboard/security");
    });

    it("links User Access to the user access page", async () => {
        render(await It_staff_view({ user: await it_staff() }));

        const links = screen.getByRole("region", { name: "Quick links" });
        expect(within(links).getByRole("link", { name: "User Access" }).getAttribute("href")).toBe("/dashboard/access");
    });

    it("links System Monitoring to the monitoring page", async () => {
        render(await It_staff_view({ user: await it_staff() }));

        const links = screen.getByRole("region", { name: "Quick links" });
        expect(within(links).getByRole("link", { name: "System Monitoring" }).getAttribute("href")).toBe("/dashboard/monitoring");
    });

    it("links Maintenance to the maintenance page", async () => {
        render(await It_staff_view({ user: await it_staff() }));

        const links = screen.getByRole("region", { name: "Quick links" });
        expect(within(links).getByRole("link", { name: "Maintenance" }).getAttribute("href")).toBe("/dashboard/maintenance");
        expect(within(links).queryByText("Coming soon")).toBeNull();
    });

    it("shows every IT Staff widget", async () => {
        render(await It_staff_view({ user: await it_staff() }));

        for (const heading of ["System health", "Quick links", "Security events", "Failed sign-ins"]) {
            expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
        }
    });
});
