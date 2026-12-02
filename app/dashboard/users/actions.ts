"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { validate_edit_user_form, validate_new_user_form, type user_form_state } from "@/lib/admin/user_form";
import {
    create_user_account,
    deactivate_user,
    reactivate_user,
    reset_user_password,
    update_user_account,
    user_action_messages,
} from "@/lib/admin/user_management";
import { require_super_admin } from "@/lib/auth/current_user";

// Actions can be called directly with a POST, not only from the page,
// so each one checks for a Super Admin again instead of trusting the page.
export async function create_user_action(_previous_state: user_form_state, form_data: FormData): Promise<user_form_state> {
    const admin = await require_super_admin();
    const result = validate_new_user_form(form_data);
    if ("field_errors" in result) return result;

    const created = create_user_account(result.input, admin.id);
    if (!created.ok) {
        const { name, email, role, employee_id } = result.input;
        return { field_errors: { email: user_action_messages[created.error] }, values: { name, email, role, employee_id } };
    }
    redirect(`/dashboard/users/${created.value.id}/edit?created=1`);
}

export async function update_user_action(
    user_id: string,
    _previous_state: user_form_state,
    form_data: FormData,
): Promise<user_form_state> {
    const admin = await require_super_admin();
    const result = validate_edit_user_form(form_data);
    if ("field_errors" in result) return result;

    const updated = update_user_account(user_id, result.input, admin.id);
    if (!updated.ok) {
        const message = user_action_messages[updated.error];
        if (updated.error === "email_taken") return { field_errors: { email: message }, values: result.input };
        if (updated.error === "own_account" || updated.error === "last_super_admin") {
            return { field_errors: { role: message }, values: result.input };
        }
        return { form_error: message, values: result.input };
    }
    return { is_saved: true, values: result.input };
}

export type account_action_state = {
    error?: string;
    notice?: string;
    temporary_password?: string; // shown once, right after a reset
};

export async function deactivate_user_action(user_id: string): Promise<account_action_state> {
    const admin = await require_super_admin();
    const result = deactivate_user(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    refresh();
    return { notice: "Account deactivated. They can't sign in until it is reactivated." };
}

export async function reactivate_user_action(user_id: string): Promise<account_action_state> {
    const admin = await require_super_admin();
    const result = reactivate_user(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    refresh();
    return { notice: "Account reactivated. They can sign in again." };
}

export async function reset_password_action(user_id: string): Promise<account_action_state> {
    const admin = await require_super_admin();
    const result = reset_user_password(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    return { temporary_password: result.value };
}
