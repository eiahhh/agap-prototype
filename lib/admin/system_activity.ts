// PROTOTYPE ONLY: system activity and sign-ins are kept in server memory and are lost on restart.
// Replace with a real audit log table before production.

export type system_activity_kind =
    | "signed_in"
    | "signed_out"
    | "account_requested"
    | "account_approved"
    | "account_rejected"
    | "password_reset_requested"
    | "user_created"
    | "user_updated"
    | "user_deactivated"
    | "user_reactivated"
    | "user_approved"
    | "permissions_updated"
    | "password_reset"
    | "sign_in_failed"
    | "announcement_published"
    | "announcement_cancelled"
    | "announcement_approved"
    | "announcement_changes_requested"
    | "records_exported";

export type system_activity_entry = {
    id: number; // 1, 2, 3… in the order things happened
    at: number;
    kind: system_activity_kind;
    actor: string; // name or email of whoever did it
    actor_id?: string; // set when the actor has an account
    detail?: string;
    target?: { type: "user" | "announcement"; id: string }; // what the action was about, for the detail page
};

export const system_activity_labels: Record<system_activity_kind, string> = {
    signed_in: "Signed in",
    signed_out: "Signed out",
    account_requested: "Requested an account",
    account_approved: "Approved an account",
    account_rejected: "Rejected an account",
    password_reset_requested: "Requested a password reset",
    user_created: "Created an account",
    user_updated: "Updated an account",
    user_deactivated: "Deactivated an account",
    user_reactivated: "Reactivated an account",
    user_approved: "Approved an invited account",
    permissions_updated: "Updated role permissions",
    password_reset: "Reset a password",
    sign_in_failed: "Failed sign-in attempt",
    announcement_published: "Published an announcement",
    announcement_cancelled: "Cancelled an announcement",
    announcement_approved: "Approved an announcement",
    announcement_changes_requested: "Sent an announcement back for changes",
    records_exported: "Exported records",
};

const activity: system_activity_entry[] = [];
let next_id = 1;

// Signed-in users and when each session ends. Sessions are signed cookies with no server record,
// so this is the only place the portal can count who is signed in.
const open_sessions = new Map<string, number>();

export function record_activity(entry: Omit<system_activity_entry, "at" | "id">, at = Date.now()) {
    activity.push({ ...entry, id: next_id++, at });
}

// Every entry, oldest first, for the Super Admin's historical records.
export function list_all_activity(): readonly system_activity_entry[] {
    return activity;
}

export function find_activity(id: number): system_activity_entry | null {
    return activity.find((entry) => entry.id === id) ?? null;
}

// Newest first. Entries from the same millisecond keep the order they were recorded in, latest first.
export function list_recent_activity(limit: number): system_activity_entry[] {
    return [...activity]
        .reverse()
        .sort((first, second) => second.at - first.at)
        .slice(0, limit);
}

export function record_sign_in(user_id: string, expires_at: number) {
    open_sessions.set(user_id, Math.max(expires_at, open_sessions.get(user_id) ?? 0));
}

export function record_sign_out(user_id: string) {
    open_sessions.delete(user_id);
}

export function count_signed_in_users(now = Date.now()): number {
    let count = 0;
    for (const expires_at of open_sessions.values()) if (expires_at > now) count += 1;
    return count;
}

// Test helper.
export function clear_system_activity() {
    activity.length = 0;
    next_id = 1;
    open_sessions.clear();
}
