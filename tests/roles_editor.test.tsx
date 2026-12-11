import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const { save_mock } = vi.hoisted(() => ({ save_mock: vi.fn() }));
vi.mock("@/app/dashboard/roles/actions", () => ({ save_permissions_action: save_mock }));

import { Roles_editor } from "@/components/admin/roles_editor";
import { default_permissions } from "@/lib/auth/permissions";

const counts = { cdrrmo: 2, super_admin: 1, it_staff: 1 };

function role_card(name: string) {
    return within(screen.getByRole("list", { name: "Roles" })).getByRole("heading", { name }).closest("li")!;
}

beforeEach(async () => {
    save_mock.mockReset();
    render(<Roles_editor initial_matrix={default_permissions} user_counts={counts} />);
});

afterEach(async () => {
    cleanup();
});

describe("Roles_editor", () => {
    it("lists each role with its users and permission count", async () => {
        expect(role_card("CDRRMO Personnel").textContent).toContain("2 users");
        expect(role_card("CDRRMO Personnel").textContent).toContain("5 of 10 permissions");
        expect(role_card("Super Administrator").textContent).toContain("1 user");
        expect(role_card("Super Administrator").textContent).toContain("6 of 10 permissions");
        expect(role_card("IT Staff").textContent).toContain("4 of 10 permissions");
    });

    it("shows the matrix with the saved switches", async () => {
        expect(screen.getByRole("switch", { name: "Prepare drafts for CDRRMO Personnel" }).getAttribute("aria-checked")).toBe("true");
        expect(screen.getByRole("switch", { name: "Prepare drafts for IT Staff" }).getAttribute("aria-checked")).toBe("false");
        expect(screen.getAllByRole("switch")).toHaveLength(30);
    });

    it("locks user and role management on for the Super Admin", async () => {
        const locked = screen.getByRole("switch", { name: "Manage roles and permissions for Super Administrator" });
        expect(locked.getAttribute("aria-checked")).toBe("true");
        expect((locked as HTMLButtonElement).disabled).toBe(true);
    });

    it("updates the draft, and Discard puts it back", async () => {
        const save = screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;
        expect(save.disabled).toBe(true);

        fireEvent.click(screen.getByRole("switch", { name: "Export historical records for IT Staff" }));

        expect(role_card("IT Staff").textContent).toContain("5 of 10 permissions");
        expect(save.disabled).toBe(false);

        fireEvent.click(screen.getByRole("button", { name: "Discard" }));
        expect(role_card("IT Staff").textContent).toContain("4 of 10 permissions");
        expect(save.disabled).toBe(true);
    });

    it("saves the whole matrix and confirms", async () => {
        const changed = { ...default_permissions, it_staff: [...default_permissions.it_staff, "records.export"] };
        save_mock.mockResolvedValue({ saved: changed });

        fireEvent.click(screen.getByRole("switch", { name: "Export historical records for IT Staff" }));
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        // Generous timeout: the transition can take over a second when the whole suite runs in parallel.
        expect(await screen.findByText("Permissions saved. They apply right away.", {}, { timeout: 5000 })).toBeTruthy();
        expect(JSON.parse(save_mock.mock.calls[0][0]).it_staff).toContain("records.export");
        // The button reads "Saving…" until the transition finishes, which can trail the toast slightly.
        const save = (await screen.findByRole("button", { name: "Save changes" }, { timeout: 5000 })) as HTMLButtonElement;
        expect(save.disabled).toBe(true);
    });

    it("shows an error and keeps the draft when saving fails", async () => {
        save_mock.mockResolvedValue({ error: "The changes couldn't be read. Reload the page and try again." });

        fireEvent.click(screen.getByRole("switch", { name: "Export historical records for IT Staff" }));
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

        await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("couldn't be read"), { timeout: 5000 });
        expect(role_card("IT Staff").textContent).toContain("5 of 10 permissions");
    });
});
