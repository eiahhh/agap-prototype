// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar, redirect_mock, refresh_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    const { vi } = await import("vitest");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), refresh_mock: vi.fn() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));
vi.mock("next/cache", () => ({ refresh: refresh_mock }));

import { create_user_action, update_user_action } from "@/app/dashboard/users/actions";
import { validate_edit_user_form, validate_new_user_form } from "@/lib/admin/user_form";
import { change_user_status, find_user_by_credentials, find_user_by_email, find_user_by_id, list_users, type user_role } from "@/lib/auth/demo_users";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { make_form_data } from "./helpers/mock_next";

async function sign_in_as(user_id: string, role: user_role) {
    const token = await sign_session({ user_id, role, expires_at: Date.now() + 60_000 });
    cookie_jar.store.set(session_cookie_name, { value: token });
}

const valid_new_user = {
    name: "  Ana   Reyes ",
    email: " Ana.Reyes@CDRRMO.gov.ph ",
    role: "it_staff" };

const it_details = { name: "IT Staff", email: "it@cdrrmo.gov.ph", role: "it_staff", employee_id: "CDRRMO-0004" };

beforeEach(async () => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
});

describe("user form validation", () => {
    it("tidies up valid input", async () => {
        expect(validate_new_user_form(make_form_data(valid_new_user))).toEqual({
            input: { name: "Ana Reyes", email: "ana.reyes@cdrrmo.gov.ph", role: "it_staff", employee_id: "" } });
    });

    it("explains every problem at once", async () => {
        expect(validate_edit_user_form(make_form_data({ name: "A", email: "not-an-email", role: "owner", employee_id: "123" }))).toMatchObject({
            field_errors: {
                name: "Enter the full name.",
                email: "Enter a valid email address.",
                role: "Select a valid role.",
                employee_id: "Use the format CDRRMO-0000." } });
    });

    it("asks for missing fields", async () => {
        expect(validate_new_user_form(make_form_data({}))).toMatchObject({
            field_errors: { name: "Enter the full name.", email: "Enter an email address.", role: "Select a role." } });
    });

    it("treats the employee ID as optional and uppercases it", async () => {
        expect(validate_edit_user_form(make_form_data({ ...it_details, employee_id: "" }))).toEqual({ input: { ...it_details, employee_id: "" } });
        expect(validate_edit_user_form(make_form_data({ ...it_details, employee_id: "cdrrmo-0004" }))).toEqual({ input: it_details });
    });
});

describe("create_user_action", () => {
    beforeEach(async () => {
        await sign_in_as("u_admin", "super_admin");
    });

    it("invites a pending account and returns its temporary password once", async () => {
        const state = await create_user_action({}, make_form_data(valid_new_user));

        expect(state.created).toMatchObject({ name: "Ana Reyes", email: "ana.reyes@cdrrmo.gov.ph" });
        expect(await find_user_by_email("ana.reyes@cdrrmo.gov.ph")).toMatchObject({ role: "it_staff", status: "pending" });
        // The temporary password is the one stored (as a hash) on the new account.
        await change_user_status((await find_user_by_email("ana.reyes@cdrrmo.gov.ph"))!, "active");
        expect(await find_user_by_credentials("ana.reyes@cdrrmo.gov.ph", state.created!.temporary_password)).not.toBeNull();
        expect(refresh_mock).toHaveBeenCalled();
    });

    it("returns field errors without creating anything", async () => {
        const state = await create_user_action({}, make_form_data({ ...valid_new_user, email: "" }));

        expect(state.field_errors?.email).toBe("Enter an email address.");
        expect(await list_users()).toHaveLength(4);
    });

    it("refuses an email that is already in use", async () => {
        const state = await create_user_action({}, make_form_data({ ...valid_new_user, email: "it@cdrrmo.gov.ph" }));

        expect(state.field_errors?.email).toBe("Another account already uses this email.");
        expect(state.values).toEqual({ name: "Ana Reyes", email: "it@cdrrmo.gov.ph", role: "it_staff", employee_id: "" });
        expect(await list_users()).toHaveLength(4);
    });
});

describe("update_user_action", () => {
    beforeEach(async () => {
        await sign_in_as("u_admin", "super_admin");
    });

    it("saves the changes", async () => {
        const state = await update_user_action("u_it", {}, make_form_data({ ...it_details, name: "IT Lead", role: "cdrrmo" }));

        expect(state.is_saved).toBe(true);
        expect(await find_user_by_id("u_it")).toMatchObject({ name: "IT Lead", role: "cdrrmo" });
    });

    it("shows a taken email next to the email field", async () => {
        const state = await update_user_action("u_it", {}, make_form_data({ ...it_details, email: "admin@cdrrmo.gov.ph" }));
        expect(state.field_errors?.email).toBe("Another account already uses this email.");
    });

    it("shows a blocked role change next to the role field", async () => {
        const admin = (await find_user_by_id("u_admin"))!;
        const state = await update_user_action(
            "u_admin",
            {},
            make_form_data({ name: admin.name, email: admin.email, role: "cdrrmo", employee_id: admin.employee_id }),
        );

        expect(state.field_errors?.role).toBe("You can't deactivate your own account or change your own role.");
        expect((await find_user_by_id("u_admin"))!.role).toBe("super_admin");
    });

    it("reports an account that no longer exists", async () => {
        const state = await update_user_action("u_missing", {}, make_form_data(it_details));
        expect(state.form_error).toBe("This account no longer exists.");
    });
});

describe("user form actions: role checks", () => {
    it.each([
        ["u_cdrrmo", "cdrrmo"],
        ["u_it", "it_staff"],
    ] as const)("sends %s to /unauthorized without changing anything", async (user_id, role) => {
        await sign_in_as(user_id, role);

        await expect(create_user_action({}, make_form_data(valid_new_user))).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        await expect(update_user_action("u_it", {}, make_form_data({ ...it_details, name: "Changed" }))).rejects.toThrow(
            "NEXT_REDIRECT:/unauthorized",
        );
        expect(await list_users()).toHaveLength(4);
        expect((await find_user_by_id("u_it"))!.name).toBe("IT Staff");
    });

    it("sends signed-out visitors to /login", async () => {
        await expect(create_user_action({}, make_form_data(valid_new_user))).rejects.toThrow("NEXT_REDIRECT:/login");
    });
});
