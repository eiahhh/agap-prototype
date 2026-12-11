"use server";

import { redirect } from "next/navigation";
import { find_user_by_credentials, record_user_sign_in } from "@/lib/auth/demo_users";
import { record_activity } from "@/lib/admin/system_activity";
import { request_ip, request_user_agent } from "@/lib/auth/client_ip";
import { clear_failed_attempts, locked_until, record_failed_attempt } from "@/lib/auth/lockout";
import { find_session_user } from "@/lib/auth/session_user";
import { can_bypass_maintenance, is_maintenance_on } from "@/lib/it/maintenance";
import { create_session, delete_session, get_session } from "@/lib/auth/session";

export type login_form_state = {
    field_errors?: {
        email?: string;
        password?: string;
    };
    form_error?: string;
    email?: string;
};

const email_pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function login(_previous_state: login_form_state, form_data: FormData): Promise<login_form_state> {
    const email = String(form_data.get("email") ?? "").trim();
    const password = String(form_data.get("password") ?? "");
    const is_remembered = form_data.get("remember") === "on";

    const field_errors: login_form_state["field_errors"] = {};
    if (!email) field_errors.email = "Enter your email address.";
    else if (!email_pattern.test(email)) field_errors.email = "Enter a valid email address.";
    if (!password) field_errors.password = "Enter your password.";

    if (field_errors.email || field_errors.password) {
        return { field_errors, email };
    }

    const ip = await request_ip();
    const actor = email.toLowerCase();

    // Checked before the password, so a locked account can't be guessed at even with the right one.
    const lock_ends_at = await locked_until(email);
    if (lock_ends_at) {
        await record_activity({ kind: "sign_in_failed", actor, ip, detail: "Account is locked" });
        return { form_error: locked_message(lock_ends_at), email };
    }

    const user = await find_user_by_credentials(email, password);
    if (!user) {
        // The attempt that trips the lock is logged once, as the lockout.
        if (await record_failed_attempt(email)) {
            await record_activity({ kind: "account_locked", actor, ip });
            return { form_error: locked_message((await locked_until(email)) ?? Date.now()), email };
        }
        await record_activity({ kind: "sign_in_failed", actor, ip });
        // Same message for unknown email and wrong password, so accounts can't be probed.
        return { form_error: "Incorrect email or password.", email };
    }

    await clear_failed_attempts(email);

    // During maintenance only people who keep access (IT Staff by default) may sign in.
    if ((await is_maintenance_on()) && !(await can_bypass_maintenance(user.role))) {
        return { form_error: "AGAP is under maintenance. Only IT Staff can sign in right now.", email };
    }

    await create_session(user.id, user.role, is_remembered, { user_agent: await request_user_agent(), ip });
    await record_user_sign_in(user);
    await record_activity({ kind: "signed_in", actor: user.name, actor_id: user.id, ip });
    redirect("/dashboard");
}

export async function logout() {
    const user = await find_session_user(await get_session());
    if (user) {
        await record_activity({ kind: "signed_out", actor: user.name, actor_id: user.id });
    }
    await delete_session();
    redirect("/login");
}

function locked_message(lock_ends_at: number): string {
    if (lock_ends_at === Number.POSITIVE_INFINITY) return "This account is locked. Contact IT Staff to unlock it.";
    const minutes = Math.max(1, Math.ceil((lock_ends_at - Date.now()) / 60_000));
    return `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
