"use server";

import { refresh } from "next/cache";
import { validate_edit_user_form, validate_new_user_form, type user_form_state } from "@/lib/admin/user_form";
import {
    approve_user,
    create_user_account,
    deactivate_user,
    reactivate_user,
    reset_user_password,
    update_user_account,
    user_action_messages,
} from "@/lib/admin/user_management";
import { require_permission } from "@/lib/auth/current_user";
import { find_user_by_id } from "@/lib/auth/demo_users";

// Actions can be called directly with a POST, not only from the page,
// so each one checks for a Super Admin again instead of trusting the page.

export async function create_user_action(_previous_state: user_form_state, form_data: FormData): Promise<user_form_state> {
    const admin = await require_permission("users.manage");
    const result = validate_new_user_form(form_data);
    if ("field_errors" in result) return result;

    const created = await create_user_account(result.input, admin.id);
    if (!created.ok) {
        return { field_errors: { email: user_action_messages[created.error] }, values: result.input };
    }
    refresh();
    const { user, temporary_password } = created.value;
    return { created: { name: user.name, email: user.email, temporary_password } };
}

export async function update_user_action(
    user_id: string,
    _previous_state: user_form_state,
    form_data: FormData,
): Promise<user_form_state> {
    const admin = await require_permission("users.manage");
    const result = validate_edit_user_form(form_data);
    if ("field_errors" in result) return result;

    const updated = await update_user_account(user_id, result.input, admin.id);
    if (!updated.ok) {
        const message = user_action_messages[updated.error];
        if (updated.error === "email_taken") return { field_errors: { email: message }, values: result.input };
        if (updated.error === "own_account" || updated.error === "last_super_admin") {
            return { field_errors: { role: message }, values: result.input };
        }
        return { form_error: message, values: result.input };
    }
    refresh();
    return { is_saved: true, values: result.input };
}

export type account_action_state = {
    error?: string;
    notice?: string;
    temporary_password?: string; // shown once, right after a reset
};

async function name_of(user_id: string): Promise<string> {
    return (await find_user_by_id(user_id))?.name ?? "The account";
}

export async function deactivate_user_action(user_id: string): Promise<account_action_state> {
    const admin = await require_permission("users.manage");
    const result = await deactivate_user(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    refresh();
    return { notice: `${await name_of(user_id)} deactivated.` };
}

export async function reactivate_user_action(user_id: string): Promise<account_action_state> {
    const admin = await require_permission("users.manage");
    const result = await reactivate_user(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    refresh();
    return { notice: `${await name_of(user_id)} activated.` };
}

export async function approve_user_action(user_id: string): Promise<account_action_state> {
    const admin = await require_permission("users.manage");
    const result = await approve_user(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    refresh();
    return { notice: `${await name_of(user_id)} approved and activated.` };
}

export async function reset_password_action(user_id: string): Promise<account_action_state> {
    const admin = await require_permission("users.manage");
    const result = await reset_user_password(user_id, admin.id);
    if (!result.ok) return { error: user_action_messages[result.error] };

    return { temporary_password: result.value };
}
