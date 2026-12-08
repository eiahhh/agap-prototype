// User Access for IT Staff (Figma "IT - USER ACCESS" and "IT - UA (ACTIVE SESSIONS)"): who is signed
// in where, each account's role and access, and the actions to sign a session out and to lock or
// unlock an account. Each action checks its rules and is logged.

import { find_activity, list_all_activity, record_activity } from "@/lib/admin/system_activity";
import { initials } from "@/lib/admin/user_list";
import { find_user_by_email, find_user_by_id, list_users, role_labels, type demo_user, type user_role } from "@/lib/auth/demo_users";
import { clear_failed_attempts, is_locked_until_unlocked, lock_email, locked_until } from "@/lib/auth/lockout";
import { all_permissions, get_permissions } from "@/lib/auth/permissions";
import { close_session, close_user_sessions, find_open_session, list_open_sessions } from "@/lib/auth/sessions";
import { mask_ip } from "./security_logs";

export type access_error = "not_found" | "own_session" | "own_account" | "super_admin" | "no_change";

export const access_error_messages: Record<access_error, string> = {
    not_found: "This session or account no longer exists.",
    own_session: "You can't sign out the session you're using. Use Sign out instead.",
    own_account: "You can't lock your own account.",
    super_admin: "Only a Super Admin can lock a Super Admin account.",
    no_change: "This account is already in that state.",
};

export type access_result = { ok: true; notice: string } | { ok: false; error: access_error };

function fail(error: access_error): access_result {
    return { ok: false, error };
}

function actor_name(actor_id: string): string {
    return find_user_by_id(actor_id)?.name ?? actor_id;
}

// Force logout of one session. The user is sent to the sign-in page on their next click.
export function revoke_session(session_id: string, actor_id: string, current_session_id: string | null): access_result {
    if (session_id === current_session_id) return fail("own_session");
    const session = find_open_session(session_id);
    const user = session ? find_user_by_id(session.user_id) : null;
    if (!session || !user) return fail("not_found");

    close_session(session_id);
    record_activity({
        kind: "session_revoked",
        actor: actor_name(actor_id),
        actor_id,
        detail: `${user.name} · ${session.device}`,
        target: { type: "user", id: user.id },
    });
    return { ok: true, notice: `${user.name} was signed out of ${session.device}.` };
}

function can_lock(user: demo_user, actor_id: string): access_error | null {
    if (user.id === actor_id) return "own_account";
    if (user.role === "super_admin" && find_user_by_id(actor_id)?.role !== "super_admin") return "super_admin";
    return null;
}

// Locks until someone unlocks it, and signs the account out everywhere.
export function lock_account(user_id: string, actor_id: string): access_result {
    const user = find_user_by_id(user_id);
    if (!user) return fail("not_found");
    const refused = can_lock(user, actor_id);
    if (refused) return fail(refused);
    if (is_locked_until_unlocked(user.email)) return fail("no_change");

    lock_email(user.email);
    const signed_out = close_user_sessions(user.id);
    record_activity({ kind: "user_locked", actor: actor_name(actor_id), actor_id, detail: user.name, target: { type: "user", id: user.id } });
    return {
        ok: true,
        notice: `${user.name} is locked${signed_out ? ` and was signed out of ${signed_out} session${signed_out === 1 ? "" : "s"}` : ""}.`,
    };
}

export function unlock_account(user_id: string, actor_id: string): access_result {
    const user = find_user_by_id(user_id);
    if (!user) return fail("not_found");
    if (!locked_until(user.email)) return fail("no_change");

    clear_failed_attempts(user.email);
    record_activity({ kind: "user_unlocked", actor: actor_name(actor_id), actor_id, detail: user.name, target: { type: "user", id: user.id } });
    return { ok: true, notice: `${user.name} can sign in again.` };
}

// Access requests (the frame's first tab). A lockout after failed sign-ins asks IT Staff to unlock
// the account: Approve unlocks it, Deny keeps it locked until someone unlocks it.
export type access_request = {
    id: number; // the lockout's activity entry
    at: number;
    user: { id: string; name: string; role: user_role };
    reason: string;
    status: "pending" | "approved" | "denied" | "expired";
};

type decision = { status: "approved" | "denied"; at: number };

const global_store = globalThis as typeof globalThis & { __agap_access_decisions?: Map<number, decision> };

function decisions(): Map<number, decision> {
    global_store.__agap_access_decisions ??= new Map();
    return global_store.__agap_access_decisions;
}

// Newest first. Only the latest lockout per account can still be pending.
export function list_access_requests(now = Date.now()): access_request[] {
    const lockouts = list_all_activity()
        .filter((entry) => entry.kind === "account_locked")
        .sort((a, b) => b.at - a.at || b.id - a.id);
    const latest = new Set<string>();
    return lockouts.flatMap((entry) => {
        const user = find_user_by_email(entry.actor);
        if (!user) return [];
        const is_latest = !latest.has(user.id);
        latest.add(user.id);
        const decided = decisions().get(entry.id);
        const status = decided?.status ?? (is_latest && locked_until(user.email, now) ? "pending" : "expired");
        return [{ id: entry.id, at: entry.at, user: { id: user.id, name: user.name, role: user.role }, reason: "Unlock account after repeated failed sign-ins", status }];
    });
}

export function decide_access_request(request_id: number, approve: boolean, actor_id: string): access_result {
    const request = list_access_requests().find((candidate) => candidate.id === request_id);
    if (!request || !find_activity(request_id)) return fail("not_found");
    if (request.status !== "pending") return fail("no_change");
    const user = find_user_by_id(request.user.id)!;

    decisions().set(request_id, { status: approve ? "approved" : "denied", at: Date.now() });
    if (approve) return unlock_account(user.id, actor_id);

    lock_email(user.email);
    record_activity({ kind: "unlock_denied", actor: actor_name(actor_id), actor_id, detail: user.name, target: { type: "user", id: user.id } });
    return { ok: true, notice: `${user.name} stays locked until someone unlocks the account.` };
}

// One row per open session: the user's role and access level, device, IP and times.
export type session_row = {
    session_id: string;
    user: { id: string; name: string; initials: string; role: user_role; role_label: string };
    access: string; // "Full access" or "4 of 10 permissions"
    device: string;
    ip: string; // masked
    since: number;
    last_active_at: number;
    is_current: boolean;
    is_locked: boolean;
};

export function access_level(role: user_role): string {
    const granted = get_permissions()[role].length;
    return granted === all_permissions.length ? "Full access" : `${granted} of ${all_permissions.length} permissions`;
}

export function list_session_rows(current_session_id: string | null, now = Date.now()): session_row[] {
    return list_open_sessions(now).flatMap((session) => {
        const user = find_user_by_id(session.user_id);
        if (!user) return [];
        return [
            {
                session_id: session.id,
                user: { id: user.id, name: user.name, initials: initials(user.name), role: user.role, role_label: role_labels[user.role] },
                access: access_level(user.role),
                device: session.device,
                ip: mask_ip(session.ip),
                since: session.created_at,
                last_active_at: session.last_active_at,
                is_current: session.id === current_session_id,
                is_locked: locked_until(user.email, now) !== null,
            },
        ];
    });
}

// Every account with its role, access level and lock state, for locking accounts that aren't signed in.
export type account_row = { id: string; name: string; email: string; role_label: string; access: string; is_locked: boolean; sessions: number };

export function list_account_rows(now = Date.now()): account_row[] {
    const open = list_open_sessions(now);
    return list_users()
        .filter((user) => user.status === "active")
        .map((user) => ({
            id: user.id,
            name: user.name,
            email: user.email,
            role_label: role_labels[user.role],
            access: access_level(user.role),
            is_locked: locked_until(user.email, now) !== null,
            sessions: open.filter((session) => session.user_id === user.id).length,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

// Test helper.
export function reset_access_decisions() {
    global_store.__agap_access_decisions = undefined;
}

export type user_access_view = { now: number; requests: access_request[]; sessions: session_row[]; accounts: account_row[] };

// Everything the page shows, read at one moment.
export function get_user_access_view(current_session_id: string | null, now = Date.now()): user_access_view {
    return {
        now,
        requests: list_access_requests(now),
        sessions: list_session_rows(current_session_id, now),
        accounts: list_account_rows(now),
    };
}
