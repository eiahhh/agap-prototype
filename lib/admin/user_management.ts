// Super Admin actions on portal accounts. Each one checks the rules that keep the portal usable
// (an admin can't lock themselves out, and there is always an active Super Admin) and logs what happened.

import { record_activity } from "./system_activity";
import {
    add_user,
    change_user_details,
    change_user_password,
    change_user_status,
    find_user_by_id,
    list_users,
    type demo_user,
    type user_details,
} from "@/lib/auth/demo_users";
import { clear_failed_attempts } from "@/lib/auth/lockout";
import { resolve_password_reset_requests } from "@/lib/auth/password_reset_requests";

export type user_action_error =
    | "not_found"
    | "email_taken"
    | "own_account" // an admin can't deactivate themselves or change their own role
    | "last_super_admin" // the last active Super Admin can't lose that access
    | "no_change"; // already in the requested state

export type created_account = { user: demo_user; temporary_password: string };

export type user_action_result<T = undefined> = { ok: true; value: T } | { ok: false; error: user_action_error };

export const user_action_messages: Record<user_action_error, string> = {
    not_found: "This account no longer exists.",
    email_taken: "Another account already uses this email.",
    own_account: "You can't deactivate your own account or change your own role.",
    last_super_admin: "The portal needs at least one active Super Admin.",
    no_change: "This account is already in that state.",
};

const temporary_password_characters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function ok<T>(value: T): user_action_result<T> {
    return { ok: true, value };
}

function fail(error: user_action_error): { ok: false; error: user_action_error } {
    return { ok: false, error };
}

async function by(actor_id: string): Promise<{ actor: string; actor_id: string }> {
    return { actor: (await find_user_by_id(actor_id))?.name ?? "Super Admin", actor_id };
}

async function is_last_active_super_admin(user: demo_user): Promise<boolean> {
    if (user.role !== "super_admin" || user.status !== "active") return false;
    return !(await list_users()).some((other) => other.id !== user.id && other.role === "super_admin" && other.status === "active");
}

// Invites someone: the account starts as pending with a temporary password the admin passes on.
// It can sign in once a Super Admin approves it.
export async function create_user_account(details: user_details, actor_id: string): Promise<user_action_result<created_account>> {
    const temporary_password = generate_temporary_password();
    const user = await add_user({ ...details, password: temporary_password });
    if (!user) return fail("email_taken");

    await record_activity({ kind: "user_created", ...(await by(actor_id)), detail: user.name, target: { type: "user", id: user.id } });
    return ok({ user, temporary_password });
}

export async function approve_user(user_id: string, actor_id: string): Promise<user_action_result> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");
    if (user.status !== "pending") return fail("no_change");

    await change_user_status(user, "active");
    await record_activity({ kind: "user_approved", ...(await by(actor_id)), detail: user.name, target: { type: "user", id: user.id } });
    return ok(undefined);
}

export async function update_user_account(user_id: string, details: user_details, actor_id: string): Promise<user_action_result<demo_user>> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");

    const is_role_change = details.role !== user.role;
    if (is_role_change && user.id === actor_id) return fail("own_account");
    if (is_role_change && await is_last_active_super_admin(user)) return fail("last_super_admin");
    if (!await change_user_details(user, details)) return fail("email_taken");

    await record_activity({ kind: "user_updated", ...(await by(actor_id)), detail: user.name, target: { type: "user", id: user.id } });
    return ok(user);
}

export async function deactivate_user(user_id: string, actor_id: string): Promise<user_action_result> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");
    if (user.id === actor_id) return fail("own_account");
    if (user.status === "deactivated") return fail("no_change");
    if (await is_last_active_super_admin(user)) return fail("last_super_admin");

    await change_user_status(user, "deactivated");
    await record_activity({ kind: "user_deactivated", ...(await by(actor_id)), detail: user.name, target: { type: "user", id: user.id } });
    return ok(undefined);
}

export async function reactivate_user(user_id: string, actor_id: string): Promise<user_action_result> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");
    if (user.status !== "deactivated") return fail("no_change");

    await change_user_status(user, "active");
    await record_activity({ kind: "user_reactivated", ...(await by(actor_id)), detail: user.name, target: { type: "user", id: user.id } });
    return ok(undefined);
}

// Sets a new temporary password and returns it once, for the admin to pass on.
// Any waiting reset request for this account is cleared.
export async function reset_user_password(user_id: string, actor_id: string): Promise<user_action_result<string>> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");

    const password = generate_temporary_password();
    await change_user_password(user, password);
    await resolve_password_reset_requests(user.email);
    await clear_failed_attempts(user.email); // a reset unlocks a locked account
    await record_activity({ kind: "password_reset", ...(await by(actor_id)), detail: user.name, target: { type: "user", id: user.id } });
    return ok(password);
}

// 12 characters without look-alikes (0/O, 1/l/I), so it can be read out or typed from a note.
export function generate_temporary_password(length = 12): string {
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(bytes, (byte) => temporary_password_characters[byte % temporary_password_characters.length]).join("");
}
