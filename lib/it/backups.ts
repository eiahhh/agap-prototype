// PROTOTYPE ONLY: backups are copies kept in server memory, so they clear on restart along with
// the data they copy. A real deployment would write database dumps to separate storage.
//
// A backup holds the portal's data: user accounts, role permissions and announcements. Sessions,
// logs and maintenance state are left out, so restoring never rewinds the audit trail.

import { list_users, replace_users, type demo_user } from "@/lib/auth/demo_users";
import { get_permissions, save_permissions, type permission_matrix } from "@/lib/auth/permissions";
import { list_advisories, replace_advisories, type advisory } from "@/lib/cdrrmo/advisories";

export const backup_retention = 10; // newest backups kept; older ones are dropped

type backup_data = { users: demo_user[]; permissions: permission_matrix; advisories: advisory[] };

export type backup = {
    id: string; // "b_1"
    created_at: number;
    created_by: string; // name
    users: number;
    announcements: number;
    size_bytes: number;
    restored_at: number | null; // the last time it was restored
};

type backup_store = { backups: (backup & { data: backup_data })[]; next_id: number };

// On globalThis like the other shared stores (see shared_stores.test.ts).
const global_store = globalThis as typeof globalThis & { __agap_backups?: backup_store };

function store(): backup_store {
    global_store.__agap_backups ??= { backups: [], next_id: 1 };
    return global_store.__agap_backups;
}

function summary(entry: backup & { data: backup_data }): backup {
    const { id, created_at, created_by, users, announcements, size_bytes, restored_at } = entry;
    return { id, created_at, created_by, users, announcements, size_bytes, restored_at };
}

export function create_backup(created_by: string, now = Date.now()): backup {
    const data: backup_data = {
        users: structuredClone([...list_users()]),
        permissions: get_permissions(),
        advisories: structuredClone([...list_advisories()]),
    };
    const current = store();
    const entry = {
        id: `b_${current.next_id++}`,
        created_at: now,
        created_by,
        users: data.users.length,
        announcements: data.advisories.length,
        size_bytes: new TextEncoder().encode(JSON.stringify(data)).length,
        restored_at: null,
        data,
    };
    current.backups.push(entry);
    current.backups.splice(0, Math.max(0, current.backups.length - backup_retention));
    return summary(entry);
}

// Newest first.
export function list_backups(): backup[] {
    return [...store().backups].reverse().map(summary);
}

export function find_backup(id: string): backup | null {
    const entry = store().backups.find((candidate) => candidate.id === id);
    return entry ? summary(entry) : null;
}

// Puts the saved data back. Returns false when the backup no longer exists.
export function restore_backup(id: string, now = Date.now()): boolean {
    const entry = store().backups.find((candidate) => candidate.id === id);
    if (!entry) return false;
    replace_users(structuredClone(entry.data.users));
    save_permissions(entry.data.permissions);
    replace_advisories(entry.data.advisories);
    entry.restored_at = now;
    return true;
}

// "Healthy" when the newest backup is under a day old.
export function backup_health(now = Date.now()): "healthy" | "overdue" | "none" {
    const newest = store().backups.at(-1);
    if (!newest) return "none";
    return now - newest.created_at < 24 * 60 * 60 * 1000 ? "healthy" : "overdue";
}

export function format_backup_size(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Test helper.
export function reset_backups() {
    global_store.__agap_backups = undefined;
}
