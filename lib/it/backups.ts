// Backups are real database dumps (lib/it/db_dump.ts), gzipped and kept in backup storage outside the
// database (lib/it/backup_storage.ts). The backups table only lists them, with a checksum that is
// checked before any restore. One runs every day on a schedule (app/api/backups/daily/route.ts),
// and IT Staff can run one by hand from the Maintenance page.

import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { db, to_ms, to_timestamp, type db_row } from "@/lib/db/client";
import { backup_storage } from "./backup_storage";
import { dump_database, restore_from_dump } from "./db_dump";

export const backup_retention = 14; // newest backups kept, two weeks of daily ones; older files are deleted
export const backup_overdue_ms = 26 * 60 * 60 * 1000; // a day, plus slack for the schedule's timing

export type backup_trigger = "manual" | "scheduled";

export type backup = {
    id: string; // "b_1"
    created_at: number;
    created_by: string; // name, or "Daily schedule"
    trigger: backup_trigger;
    file: string;
    storage: string;
    sha256: string;
    users: number;
    announcements: number;
    tables: number;
    rows: number;
    size_bytes: number;
    restored_at: number | null; // the last time it was restored
};

const columns = "id, created_at, created_by, trigger, file, storage, sha256, users, announcements, tables, rows, size_bytes, restored_at";

function from_row(row: db_row): backup {
    return {
        id: String(row.id),
        created_at: to_ms(row.created_at),
        created_by: String(row.created_by),
        trigger: row.trigger as backup_trigger,
        file: String(row.file),
        storage: String(row.storage),
        sha256: String(row.sha256),
        users: Number(row.users),
        announcements: Number(row.announcements),
        tables: Number(row.tables),
        rows: Number(row.rows),
        size_bytes: Number(row.size_bytes),
        restored_at: row.restored_at === null ? null : to_ms(row.restored_at),
    };
}

function sha256(bytes: Uint8Array): string {
    return createHash("sha256").update(bytes).digest("hex");
}

// "agap-2026-12-11T0200Z-b_3.sql.gz"
function file_name(id: string, now: number): string {
    return `agap-${new Date(now).toISOString().slice(0, 16).replace(":", "")}Z-${id}.sql.gz`;
}

export class backup_error extends Error {
    constructor(message: string) {
        super(message);
        this.name = "backup_error";
    }
}

async function record_run(trigger: backup_trigger, now: number, result: { backup_id: string } | { error: string }) {
    await db().query("insert into backup_runs (at, trigger, ok, backup_id, error) values ($1, $2, $3, $4, $5)", [
        to_timestamp(now),
        trigger,
        "backup_id" in result,
        "backup_id" in result ? result.backup_id : null,
        "error" in result ? result.error.slice(0, 500) : null,
    ]);
    await db().query("delete from backup_runs where at < $1", [to_timestamp(now - 90 * 24 * 60 * 60 * 1000)]);
}

// Dumps the database, saves the file, then lists it. Throws backup_error when any step fails;
// every attempt, good or bad, is recorded in backup_runs.
export async function create_backup(created_by: string, now = Date.now(), trigger: backup_trigger = "manual"): Promise<backup> {
    try {
        const storage = backup_storage();
        const [{ next }] = await db().query<{ next: number }>("select coalesce(max(substring(id from 3)::int), 0) + 1 as next from backups");
        const id = `b_${next}`;
        const dump = await dump_database(now);
        const bytes = new Uint8Array(gzipSync(dump.sql));
        const file = file_name(id, now);
        await storage.put(file, bytes);

        const [counts] = await db().query<{ users: number; announcements: number }>(
            "select (select count(*) from users)::int as users, (select count(*) from advisories)::int as announcements",
        );
        const [row] = await db().query(
            `insert into backups (id, created_at, created_by, trigger, file, storage, sha256, users, announcements, tables, rows, size_bytes)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning ${columns}`,
            [id, to_timestamp(now), created_by, trigger, file, storage.name, sha256(bytes), counts.users, counts.announcements, dump.tables, dump.rows, bytes.length],
        );
        await record_run(trigger, now, { backup_id: id });
        await prune_backups();
        return from_row(row);
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        await record_run(trigger, now, { error: message });
        throw new backup_error(`Backup failed: ${message}`);
    }
}

// Keeps the newest backup_retention backups and deletes the files of the rest.
// A file that can't be deleted right now stays listed, to be tried again next time.
async function prune_backups() {
    const old = await db().query<{ id: string; file: string }>(
        "select id, file from backups order by created_at desc, substring(id from 3)::int desc offset $1",
        [backup_retention],
    );
    for (const item of old) {
        try {
            await backup_storage().remove(item.file);
            await db().query("delete from backups where id = $1", [item.id]);
        } catch {
            // Left for the next backup to retry.
        }
    }
}

// Newest first.
export async function list_backups(): Promise<backup[]> {
    return (await db().query(`select ${columns} from backups order by created_at desc, substring(id from 3)::int desc`)).map(from_row);
}

export async function find_backup(id: string): Promise<backup | null> {
    const [row] = await db().query(`select ${columns} from backups where id = $1`, [id]);
    return row ? from_row(row) : null;
}

// Downloads a backup's dump and checks it is the file that was saved.
export async function read_backup_file(item: backup): Promise<string> {
    const bytes = await backup_storage().get(item.file);
    if (!bytes) throw new backup_error(`The file for ${item.id} is missing from ${item.storage}`);
    if (sha256(bytes) !== item.sha256) throw new backup_error(`The file for ${item.id} doesn't match its checksum, so it was not restored`);
    try {
        return gunzipSync(bytes).toString("utf8");
    } catch {
        throw new backup_error(`The file for ${item.id} can't be unpacked`);
    }
}

// Puts the data back from a backup's dump, all in one transaction: if anything fails, nothing changes.
// Returns false when the backup no longer exists. Throws backup_error when its file is missing or damaged.
export async function restore_backup(id: string, now = Date.now()): Promise<boolean> {
    const item = await find_backup(id);
    if (!item) return false;
    const sql = await read_backup_file(item);
    return db().transaction(async (tx) => {
        await restore_from_dump(sql, tx);
        await tx.query("update backups set restored_at = $2 where id = $1", [id, to_timestamp(now)]);
        return true;
    });
}

export type backup_health = "healthy" | "overdue" | "failing" | "none";

export type backup_status = {
    health: backup_health;
    last_backup_at: number | null;
    last_run: { at: number; ok: boolean; error: string | null; trigger: backup_trigger } | null;
    storage: string | null; // null when storage isn't set up
    storage_error: string | null;
};

// "healthy": newest backup under a day old and the last attempt worked. "failing": the last attempt failed.
export async function get_backup_status(now = Date.now()): Promise<backup_status> {
    const [newest] = await db().query("select created_at from backups order by created_at desc limit 1");
    const [run] = await db().query("select at, ok, error, trigger from backup_runs order by at desc, id desc limit 1");
    let storage: string | null = null;
    let storage_error: string | null = null;
    try {
        storage = backup_storage().name;
    } catch (error) {
        storage_error = error instanceof Error ? error.message : "Backup storage isn't set up";
    }
    const last_backup_at = newest ? to_ms(newest.created_at) : null;
    const last_run = run ? { at: to_ms(run.at), ok: Boolean(run.ok), error: (run.error as string | null) ?? null, trigger: run.trigger as backup_trigger } : null;

    let health: backup_health;
    if (last_run && !last_run.ok) health = "failing";
    else if (last_backup_at === null) health = "none";
    else health = now - last_backup_at < backup_overdue_ms ? "healthy" : "overdue";
    return { health, last_backup_at, last_run, storage, storage_error };
}

export function format_backup_size(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
