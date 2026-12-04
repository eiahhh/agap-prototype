import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { It_staff_view } from "@/components/dashboard/it_staff_view";
import { find_user_by_id } from "@/lib/auth/demo_users";

const it_staff = find_user_by_id("u_it")!;

afterEach(() => {
    cleanup();
});

describe("IT Staff dashboard: quick links", () => {
    it("links Security Logs to the system activity log", () => {
        render(<It_staff_view user={it_staff} />);

        const links = screen.getByRole("region", { name: "Quick links" });
        expect(within(links).getByRole("link", { name: "Security Logs" }).getAttribute("href")).toBe("/dashboard/activity");
    });

    it("shows Monitoring and Maintenance as coming soon instead of broken links", () => {
        render(<It_staff_view user={it_staff} />);

        const links = screen.getByRole("region", { name: "Quick links" });
        for (const label of ["System Monitoring", "Maintenance"]) {
            expect(within(links).getByText(label)).toBeTruthy();
            expect(within(links).queryByRole("link", { name: new RegExp(label) })).toBeNull();
        }
        expect(within(links).getAllByText("Coming soon")).toHaveLength(2);
    });

    it("shows every IT Staff widget", () => {
        render(<It_staff_view user={it_staff} />);

        for (const heading of ["System health", "Quick links", "Security events", "Failed sign-ins"]) {
            expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
        }
    });
});
