// User Access for IT Staff (Figma "IT - USER ACCESS" and "IT - UA (ACTIVE SESSIONS)"): who is signed
// in where, each account's role and access, and the actions to sign a session out and to lock or
// unlock an account. Each action checks its rules and is logged.

import { find_activity, list_all_activity, record_activity } from "@/lib/admin/system_activity";
import { initials } from "@/lib/admin/user_list";
import { find_user_by_id, list_users, role_labels, type demo_user, type user_role } from "@/lib/auth/demo_users";
import { clear_failed_attempts, is_locked_until_unlocked, lock_email, locked_until } from "@/lib/auth/lockout";
import { all_permissions, get_permissions, type permission_matrix } from "@/lib/auth/permissions";
import { close_session, close_user_sessions, find_open_session, list_open_sessions } from "@/lib/auth/sessions";
import { db, to_timestamp } from "@/lib/db/client";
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

async function actor_name(actor_id: string): Promise<string> {
    return (await find_user_by_id(actor_id))?.name ?? actor_id;
}

// Force logout of one session. The user is sent to the sign-in page on their next click.
export async function revoke_session(session_id: string, actor_id: string, current_session_id: string | null): Promise<access_result> {
    if (session_id === current_session_id) return fail("own_session");
    const session = await find_open_session(session_id);
    const user = session ? await find_user_by_id(session.user_id) : null;
    if (!session || !user) return fail("not_found");

    await close_session(session_id);
    await record_activity({
        kind: "session_revoked",
        actor: await actor_name(actor_id),
        actor_id,
        detail: `${user.name} · ${session.device}`,
        target: { type: "user", id: user.id },
    });
    return { ok: true, notice: `${user.name} was signed out of ${session.device}.` };
}

async function can_lock(user: demo_user, actor_id: string): Promise<access_error | null> {
    if (user.id === actor_id) return "own_account";
    if (user.role === "super_admin" && (await find_user_by_id(actor_id))?.role !== "super_admin") return "super_admin";
    return null;
}

// Locks until someone unlocks it, and signs the account out everywhere.
export async function lock_account(user_id: string, actor_id: string): Promise<access_result> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");
    const refused = await can_lock(user, actor_id);
    if (refused) return fail(refused);
    if (await is_locked_until_unlocked(user.email)) return fail("no_change");

    await lock_email(user.email);
    const signed_out = await close_user_sessions(user.id);
    await record_activity({ kind: "user_locked", actor: await actor_name(actor_id), actor_id, detail: user.name, target: { type: "user", id: user.id } });
    return {
        ok: true,
        notice: `${user.name} is locked${signed_out ? ` and was signed out of ${signed_out} session${signed_out === 1 ? "" : "s"}` : ""}.`,
    };
}

export async function unlock_account(user_id: string, actor_id: string): Promise<access_result> {
    const user = await find_user_by_id(user_id);
    if (!user) return fail("not_found");
    if (!(await locked_until(user.email))) return fail("no_change");

    await clear_failed_attempts(user.email);
    await record_activity({ kind: "user_unlocked", actor: await actor_name(actor_id), actor_id, detail: user.name, target: { type: "user", id: user.id } });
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

async function decisions(): Promise<Map<number, "approved" | "denied">> {
    const rows = await db().query<{ request_id: unknown; status: "approved" | "denied" }>("select request_id, status from access_decisions");
    return new Map(rows.map((row) => [Number(row.request_id), row.status]));
}

// Newest first. Only the latest lockout per account can still be pending.
export async function list_access_requests(now = Date.now()): Promise<access_request[]> {
    const lockouts = (await list_all_activity())
        .filter((entry) => entry.kind === "account_locked")
        .sort((a, b) => b.at - a.at || b.id - a.id);
    const users_by_email = new Map((await list_users()).map((user) => [user.email, user]));
    const decided = await decisions();
    const latest = new Set<string>();
    const requests: access_request[] = [];
    for (const entry of lockouts) {
        const user = users_by_email.get(entry.actor.trim().toLowerCase());
        if (!user) continue;
        const is_latest = !latest.has(user.id);
        latest.add(user.id);
        const status = decided.get(entry.id) ?? (is_latest && (await locked_until(user.email, now)) ? "pending" : "expired");
        requests.push({ id: entry.id, at: entry.at, user: { id: user.id, name: user.name, role: user.role }, reason: "Unlock account after repeated failed sign-ins", status });
    }
    return requests;
}

export async function decide_access_request(request_id: number, approve: boolean, actor_id: string): Promise<access_result> {
    const request = (await list_access_requests()).find((candidate) => candidate.id === request_id);
    if (!request || !(await find_activity(request_id))) return fail("not_found");
    if (request.status !== "pending") return fail("no_change");
    const user = (await find_user_by_id(request.user.id))!;

    // The primary key makes a second decision on the same request a no-op.
    const saved = await db().query(
        "insert into access_decisions (request_id, status, decided_at) values ($1, $2, $3) on conflict do nothing returning 1",
        [request_id, approve ? "approved" : "denied", to_timestamp(Date.now())],
    );
    if (saved.length === 0) return fail("no_change");
    if (approve) return unlock_account(user.id, actor_id);

    await lock_email(user.email);
    await record_activity({ kind: "unlock_denied", actor: await actor_name(actor_id), actor_id, detail: user.name, target: { type: "user", id: user.id } });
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

function access_level_from(matrix: permission_matrix, role: user_role): string {
    const granted = matrix[role].length;
    return granted === all_permissions.length ? "Full access" : `${granted} of ${all_permissions.length} permissions`;
}

export async function access_level(role: user_role): Promise<string> {
    return access_level_from(await get_permissions(), role);
}

export async function list_session_rows(current_session_id: string | null, now = Date.now()): Promise<session_row[]> {
    const [sessions, users, matrix] = await Promise.all([list_open_sessions(now), list_users(), get_permissions()]);
    const by_id = new Map(users.map((user) => [user.id, user]));
    const rows: session_row[] = [];
    for (const session of sessions) {
        const user = by_id.get(session.user_id);
        if (!user) continue;
        rows.push({
            session_id: session.id,
            user: { id: user.id, name: user.name, initials: initials(user.name), role: user.role, role_label: role_labels[user.role] },
            access: access_level_from(matrix, user.role),
            device: session.device,
            ip: mask_ip(session.ip),
            since: session.created_at,
            last_active_at: session.last_active_at,
            is_current: session.id === current_session_id,
            is_locked: (await locked_until(user.email, now)) !== null,
        });
    }
    return rows;
}

// Every account with its role, access level and lock state, for locking accounts that aren't signed in.
export type account_row = { id: string; name: string; email: string; role_label: string; access: string; is_locked: boolean; sessions: number };

export async function list_account_rows(now = Date.now()): Promise<account_row[]> {
    const [open, users, matrix] = await Promise.all([list_open_sessions(now), list_users(), get_permissions()]);
    const rows: account_row[] = [];
    for (const user of users.filter((candidate) => candidate.status === "active")) {
        rows.push({
            id: user.id,
            name: user.name,
            email: user.email,
            role_label: role_labels[user.role],
            access: access_level_from(matrix, user.role),
            is_locked: (await locked_until(user.email, now)) !== null,
            sessions: open.filter((session) => session.user_id === user.id).length,
        });
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export type user_access_view = { now: number; requests: access_request[]; sessions: session_row[]; accounts: account_row[] };

// Everything the page shows, read at one moment.
export async function get_user_access_view(current_session_id: string | null, now = Date.now()): Promise<user_access_view> {
    return {
        now,
        requests: await list_access_requests(now),
        sessions: await list_session_rows(current_session_id, now),
        accounts: await list_account_rows(now),
    };
}
