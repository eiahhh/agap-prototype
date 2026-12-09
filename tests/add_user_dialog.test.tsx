import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/app/dashboard/users/actions", () => ({
    create_user_action: vi.fn(async (_state: unknown, form_data: FormData) => ({
        field_errors: { email: "Another account already uses this email." },
        values: {
            name: String(form_data.get("name") ?? ""),
            email: String(form_data.get("email") ?? ""),
            role: String(form_data.get("role") ?? ""),
            employee_id: "",
        },
    })),
}));

import { Add_user_dialog } from "@/components/admin/add_user_dialog";

const role_options = [
    { value: "cdrrmo", label: "CDRRMO" },
    { value: "it_staff", label: "IT Staff" },
];

// jsdom has no <dialog> modal support.
HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
};

afterEach(cleanup);

async function submit_duplicate(role: string) {
    render(<Add_user_dialog role_options={role_options} />);
    fireEvent.click(screen.getByRole("button", { name: "Add user" }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "New Officer" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "cdrrmo@cdrrmo.gov.ph" } });
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: role } });
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
    });
    await screen.findByText("Another account already uses this email.");
}

describe("Add user dialog", () => {
    it("keeps the chosen role and the typed details after a validation error", async () => {
        await submit_duplicate("it_staff");

        expect(screen.getByLabelText<HTMLSelectElement>("Role").value).toBe("it_staff");
        expect(screen.getByLabelText<HTMLInputElement>("Full name").value).toBe("New Officer");
        expect(screen.getByLabelText<HTMLInputElement>("Email address").value).toBe("cdrrmo@cdrrmo.gov.ph");
    });

    it("keeps the role when the same mistake is submitted twice", async () => {
        await submit_duplicate("it_staff");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Send invitation" }));
        });

        expect(screen.getByLabelText<HTMLSelectElement>("Role").value).toBe("it_staff");
    });
});
