// Backups, stored in the backups table: a copy of the portal's data (user accounts with their
// password hashes, role permissions and announcements) as JSON. Sessions, logs and maintenance
// state are left out, so restoring never rewinds the audit trail.
// (Card 3 moves these to real database dumps in separate storage.)

import { list_stored_users, replace_users, type stored_user } from "@/lib/auth/demo_users";
import { get_permissions, save_permissions, type permission_matrix } from "@/lib/auth/permissions";
import { list_advisories, replace_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { db, to_ms, to_timestamp, type db_row } from "@/lib/db/client";

export const backup_retention = 10; // newest backups kept; older ones are dropped

type backup_data = { users: stored_user[]; permissions: permission_matrix; advisories: advisory[] };

export type backup = {
    id: string; // "b_1"
    created_at: number;
    created_by: string; // name
    users: number;
    announcements: number;
    size_bytes: number;
    restored_at: number | null; // the last time it was restored
};

const columns = "id, created_at, created_by, users, announcements, size_bytes, restored_at";

function from_row(row: db_row): backup {
    return {
        id: String(row.id),
        created_at: to_ms(row.created_at),
        created_by: String(row.created_by),
        users: Number(row.users),
        announcements: Number(row.announcements),
        size_bytes: Number(row.size_bytes),
        restored_at: row.restored_at === null ? null : to_ms(row.restored_at),
    };
}

export async function create_backup(created_by: string, now = Date.now()): Promise<backup> {
    const data: backup_data = { users: await list_stored_users(), permissions: await get_permissions(), advisories: await list_advisories() };
    const json = JSON.stringify(data);
    return db().transaction(async (tx) => {
        // Numbered b_1, b_2… in the order they were taken.
        const [{ next }] = await tx.query<{ next: number }>(
            "select coalesce(max(substring(id from 3)::int), 0) + 1 as next from backups",
        );
        const [row] = await tx.query(
            `insert into backups (id, created_at, created_by, users, announcements, size_bytes, data)
             values ($1, $2, $3, $4, $5, $6, $7::jsonb) returning ${columns}`,
            [`b_${next}`, to_timestamp(now), created_by, data.users.length, data.advisories.length, new TextEncoder().encode(json).length, json],
        );
        await tx.query("delete from backups where id not in (select id from backups order by created_at desc, substring(id from 3)::int desc limit $1)", [
            backup_retention,
        ]);
        return from_row(row);
    });
}

// Newest first.
export async function list_backups(): Promise<backup[]> {
    return (await db().query(`select ${columns} from backups order by created_at desc, substring(id from 3)::int desc`)).map(from_row);
}

export async function find_backup(id: string): Promise<backup | null> {
    const [row] = await db().query(`select ${columns} from backups where id = $1`, [id]);
    return row ? from_row(row) : null;
}

// Puts the saved data back, all in one transaction. Returns false when the backup no longer exists.
export async function restore_backup(id: string, now = Date.now()): Promise<boolean> {
    return db().transaction(async (tx) => {
        const [row] = await tx.query<{ data: unknown }>("select data from backups where id = $1 for update", [id]);
        if (!row) return false;
        const data = (typeof row.data === "string" ? JSON.parse(row.data) : row.data) as backup_data;
        await replace_advisories(data.advisories, tx);
        await replace_users(data.users, tx);
        await save_permissions(data.permissions, tx);
        await tx.query("update backups set restored_at = $2 where id = $1", [id, to_timestamp(now)]);
        return true;
    });
}

// "Healthy" when the newest backup is under a day old.
export async function backup_health(now = Date.now()): Promise<"healthy" | "overdue" | "none"> {
    const [newest] = await db().query("select created_at from backups order by created_at desc limit 1");
    if (!newest) return "none";
    return now - to_ms(newest.created_at) < 24 * 60 * 60 * 1000 ? "healthy" : "overdue";
}

export function format_backup_size(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
