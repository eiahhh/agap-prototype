// The audit trail, stored in the system_activity table. Entries are only ever added.

import { db, to_ms, to_timestamp, type db_row } from "@/lib/db/client";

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
    | "records_exported"
    | "account_locked"
    | "unauthorized_access"
    | "session_revoked"
    | "user_locked"
    | "user_unlocked"
    | "unlock_denied"
    | "maintenance_started"
    | "maintenance_ended"
    | "maintenance_message_updated"
    | "backup_created"
    | "backup_restored"
    | "pubmat_downloaded";

export type system_activity_entry = {
    id: number; // 1, 2, 3… in the order things happened
    at: number;
    kind: system_activity_kind;
    actor: string; // name or email of whoever did it
    actor_id?: string; // set when the actor has an account
    detail?: string;
    target?: { type: "user" | "announcement"; id: string }; // what the action was about, for the detail page
    ip?: string; // where the request came from, for security events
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
    account_locked: "Account locked after failed sign-ins",
    unauthorized_access: "Tried to open a page without access",
    session_revoked: "Signed out a session",
    user_locked: "Locked an account",
    user_unlocked: "Unlocked an account",
    unlock_denied: "Denied an unlock request",
    maintenance_started: "Turned on maintenance mode",
    maintenance_ended: "Turned off maintenance mode",
    maintenance_message_updated: "Updated the maintenance message",
    backup_created: "Ran a backup",
    backup_restored: "Restored a backup",
    pubmat_downloaded: "Downloaded a pubmat",
};

const columns = "id, at, kind, actor, actor_id, detail, target_type, target_id, ip";

function from_row(row: db_row): system_activity_entry {
    const entry: system_activity_entry = { id: Number(row.id), at: to_ms(row.at), kind: row.kind as system_activity_kind, actor: String(row.actor) };
    if (row.actor_id !== null) entry.actor_id = String(row.actor_id);
    if (row.detail !== null) entry.detail = String(row.detail);
    if (row.target_type !== null) entry.target = { type: row.target_type as "user" | "announcement", id: String(row.target_id) };
    if (row.ip !== null) entry.ip = String(row.ip);
    return entry;
}

export async function record_activity(entry: Omit<system_activity_entry, "at" | "id">, at = Date.now()) {
    await db().query(
        "insert into system_activity (at, kind, actor, actor_id, detail, target_type, target_id, ip) values ($1, $2, $3, $4, $5, $6, $7, $8)",
        [to_timestamp(at), entry.kind, entry.actor, entry.actor_id ?? null, entry.detail ?? null, entry.target?.type ?? null, entry.target?.id ?? null, entry.ip ?? null],
    );
}

// Every entry, oldest first, for the Super Admin's historical records.
export async function list_all_activity(): Promise<system_activity_entry[]> {
    return (await db().query(`select ${columns} from system_activity order by id`)).map(from_row);
}

export async function find_activity(id: number): Promise<system_activity_entry | null> {
    if (!Number.isSafeInteger(id)) return null;
    const [row] = await db().query(`select ${columns} from system_activity where id = $1`, [id]);
    return row ? from_row(row) : null;
}

// Newest first. Entries from the same millisecond keep the order they were recorded in, latest first.
export async function list_recent_activity(limit: number): Promise<system_activity_entry[]> {
    return (await db().query(`select ${columns} from system_activity order by at desc, id desc limit $1`, [limit])).map(from_row);
}
