// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as run_daily } from "@/app/api/backups/daily/route";
import { list_all_activity, record_activity } from "@/lib/admin/system_activity";
import { add_user, find_user_by_email, list_users } from "@/lib/auth/demo_users";
import { find_open_session, open_session } from "@/lib/auth/sessions";
import { advisory_levels, create_advisory, list_advisories } from "@/lib/cdrrmo/advisories";
import { db, use_db } from "@/lib/db/client";
import { backup_storage, folder_storage, memory_backup_storage, use_backup_storage } from "@/lib/it/backup_storage";
import { backup_retention, create_backup, get_backup_status, list_backups, read_backup_file, restore_backup } from "@/lib/it/backups";
import { dump_database, dump_sections, restored_tables } from "@/lib/it/db_dump";
import { run_scheduled_backup, scheduled_actor } from "@/lib/it/maintenance_tasks";
import { create_test_db } from "./helpers/test_db";

const now = Date.UTC(2026, 11, 11, 18, 0); // 2:00 AM Manila, Dec 12
const hour = 3_600_000;
const tricky = "Line one\n\nLine 'two' with \\ a backslash, Dasmariñas, “quotes” and a tab\there";

let storage: ReturnType<typeof memory_backup_storage>;

beforeEach(async () => {
    storage = memory_backup_storage();
    use_backup_storage(storage);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

// Every row of every table, for comparing two databases.
async function snapshot(run = db()) {
    const tables = await run.query<{ name: string }>(
        "select tablename as name from pg_tables where schemaname = 'public' and tablename not in ('schema_migrations', 'backups') order by tablename",
    );
    const result: Record<string, unknown[]> = {};
    for (const { name } of tables) result[name] = await run.query(`select * from "${name}" order by 1`);
    return result;
}

async function add_announcement(message = "Classes are suspended.") {
    return create_advisory({ title: "After the backup", level: advisory_levels[0], coverage: "Citywide", message }, "u_cdrrmo");
}

describe("the dump", () => {
    it("holds every table except the backup list, with a header saying how to restore it", async () => {
        const { sql, tables, rows } = await dump_database(now);

        expect(sql.split("\n").slice(0, 4)).toEqual([
            "-- AGAP database dump",
            `-- Created 2026-12-11T18:00:00.000Z: ${tables} tables, ${rows} rows.`,
            '-- Restore into a database with the AGAP migrations applied: psql "$DATABASE_URL" -f this-file.sql',
            "begin;",
        ]);
        const sections = dump_sections(sql);
        expect([...sections.keys()].sort()).toEqual(Object.keys(await snapshot()).sort());
        expect(sections.has("backups")).toBe(false);
        // Tables are written parents first, so the file loads without breaking any reference.
        const order = [...sections.keys()];
        expect(order.indexOf("users")).toBeLessThan(order.indexOf("sessions"));
        expect(order.indexOf("notifications")).toBeLessThan(order.indexOf("notification_reads"));
    });

    it("rebuilds a fresh database exactly, values and identity counters included", async () => {
        await add_announcement(tricky);
        await record_activity({ kind: "signed_in", actor: "CDRRMO Officer", actor_id: "u_cdrrmo" }, now);
        const { sql } = await dump_database(now);
        const original = await snapshot();

        // A second, empty database with the same migrations, loaded from the file alone, as psql would.
        const app_db = db();
        const { pg, client } = await create_test_db();
        use_db(app_db); // create_test_db points the app at the new database; keep it on the test's own
        try {
            await pg.exec(sql);
            expect(await snapshot(client)).toEqual(original);
            // New rows carry on numbering after the restored ones.
            const [{ id }] = await client.query<{ id: number }>("insert into system_activity (at, kind, actor) values (now(), 'sign_in', 'x') returning id");
            const [{ max }] = await client.query<{ max: number }>("select max(id) as max from system_activity where actor <> 'x'");
            expect(Number(id)).toBe(Number(max) + 1);
        } finally {
            await pg.close();
        }
    }, 60_000); // starting a second Postgres with every migration is slow when the whole suite runs

    it("keeps line breaks, quotes, backslashes and accents on one line each", async () => {
        await add_announcement(tricky);
        const { sql } = await dump_database(now);

        const row = sql.split("\n").find((line) => line.includes("Line one"))!;
        expect(row).toContain(String.raw`E'Line one\n\nLine ''two'' with \\ a backslash, Dasmariñas, “quotes” and a tab	here'`);
    });
});

describe("backing up", () => {
    it("saves a gzipped dump to storage and lists it with its checksum", async () => {
        const backup = await create_backup("IT Staff", now);

        expect(backup).toMatchObject({ id: "b_1", trigger: "manual", storage: "Test storage", file: "agap-2026-12-11T1800Z-b_1.sql.gz" });
        const bytes = storage.files.get(backup.file)!;
        expect(bytes.length).toBe(backup.size_bytes);
        expect(gunzipSync(bytes).toString("utf8")).toMatch(/^-- AGAP database dump\n/);
        expect(backup.sha256).toMatch(/^[0-9a-f]{64}$/);
        expect(backup.rows).toBeGreaterThan(0);
    });

    it("lists nothing when storage fails, and records the failure", async () => {
        storage.failing = true;

        await expect(create_backup("IT Staff", now)).rejects.toThrow("Backup failed: Storage is unreachable");

        expect(await list_backups()).toEqual([]);
        expect(await get_backup_status(now)).toMatchObject({ health: "failing", last_run: { ok: false, error: "Storage is unreachable" } });
    });

    it("deletes the files of backups past the retention limit", async () => {
        for (let index = 0; index < backup_retention + 2; index++) await create_backup("IT Staff", now + index * hour);

        const kept = await list_backups();
        expect(kept).toHaveLength(backup_retention);
        expect([...storage.files.keys()].sort()).toEqual(kept.map((item) => item.file).sort());
        expect(kept.at(-1)!.id).toBe("b_3");
    });

    it("keeps an old backup listed when its file can't be deleted yet", async () => {
        for (let index = 0; index < backup_retention; index++) await create_backup("IT Staff", now + index * hour);
        const remove = storage.remove;
        storage.remove = async () => {
            throw new Error("Storage is unreachable");
        };
        await create_backup("IT Staff", now + backup_retention * hour);
        expect(await list_backups()).toHaveLength(backup_retention + 1);

        storage.remove = remove;
        await create_backup("IT Staff", now + (backup_retention + 1) * hour);
        expect(await list_backups()).toHaveLength(backup_retention);
    });
});

describe("restoring", () => {
    it("puts accounts, permissions, announcements and notifications back as they were", async () => {
        const before = await snapshot();
        const backup = await create_backup("IT Staff", now);

        await add_announcement();
        await db().query("delete from advisories where id = (select id from advisories order by id limit 1)");
        await add_user({ email: "new@cdrrmo.gov.ph", password: "Newuser@2026", name: "New User", role: "cdrrmo", employee_id: "CDRRMO-0099" });
        await db().query("update users set name = 'Renamed' where id = 'u_cdrrmo'");
        await db().query("delete from role_permissions where role = 'cdrrmo'");
        await db().query("delete from notifications");

        expect(await restore_backup(backup.id, now + hour)).toBe(true);

        const after = await snapshot();
        for (const table of restored_tables) expect(after[table], table).toEqual(before[table]);
        expect(await find_user_by_email("new@cdrrmo.gov.ph")).toBeNull();
        expect((await list_backups())[0].restored_at).toBe(now + hour);
    });

    it("never rewinds the logs, and keeps people signed in whose accounts are still there", async () => {
        const session = await open_session({ user_id: "u_it", user_agent: "test", ip: "127.0.0.1", expires_at: now + 8 * hour }, now);
        const backup = await create_backup("IT Staff", now);
        await record_activity({ kind: "maintenance_started", actor: "IT Staff", actor_id: "u_it" }, now + hour);
        const activity = (await list_all_activity()).length;

        await restore_backup(backup.id, now + 2 * hour);

        expect((await list_all_activity()).length).toBe(activity);
        expect(await find_open_session(session, now + 2 * hour)).not.toBeNull();
    });

    it("restores from a backup taken before later backups were deleted", async () => {
        const first = await create_backup("IT Staff", now);
        await add_announcement();
        await create_backup("IT Staff", now + hour);
        const count = (await list_advisories()).length;

        await restore_backup(first.id, now + 2 * hour);

        expect((await list_advisories()).length).toBe(count - 1);
        expect(await list_backups()).toHaveLength(2);
    });

    it("refuses a backup whose file is missing, changing nothing", async () => {
        const backup = await create_backup("IT Staff", now);
        await add_announcement();
        const before = await snapshot();
        storage.files.delete(backup.file);

        await expect(restore_backup(backup.id, now + hour)).rejects.toThrow(`The file for b_1 is missing from Test storage`);
        expect(await snapshot()).toEqual(before);
    });

    it("refuses a file that was changed after the backup, changing nothing", async () => {
        const backup = await create_backup("IT Staff", now);
        const before = await snapshot();
        const tampered = gunzipSync(storage.files.get(backup.file)!).toString("utf8").replace("CDRRMO Officer", "Someone Else");
        storage.files.set(backup.file, new Uint8Array(gzipSync(tampered)));

        await expect(restore_backup(backup.id, now + hour)).rejects.toThrow("doesn't match its checksum");
        expect(await snapshot()).toEqual(before);
        expect((await list_backups())[0].restored_at).toBeNull();
    });

    it("rolls everything back when the dump can't be loaded", async () => {
        const backup = await create_backup("IT Staff", now);
        const sql = await read_backup_file(backup);
        // A dump whose announcements section is broken half way through the restore.
        const broken = sql.replace(/(-- table: advisories[^\n]*\n)insert into/, "$1insert into nowhere");
        const bytes = new Uint8Array(gzipSync(broken));
        storage.files.set(backup.file, bytes);
        await db().query("update backups set sha256 = $2, size_bytes = $3 where id = $1", [
            backup.id,
            (await import("node:crypto")).createHash("sha256").update(bytes).digest("hex"),
            bytes.length,
        ]);
        await db().query("update users set name = 'Changed' where id = 'u_cdrrmo'");
        const before = await snapshot();

        await expect(restore_backup(backup.id, now + hour)).rejects.toThrow();
        expect(await snapshot()).toEqual(before);
    });

    it("says false for a backup that no longer exists", async () => {
        expect(await restore_backup("b_404", now)).toBe(false);
    });
});

describe("the daily schedule", () => {
    const secret = "test-cron-secret-0123456789";
    const call = (authorization?: string) =>
        run_daily(new Request("http://localhost:3000/api/backups/daily", { headers: authorization ? { authorization } : {} }));

    beforeEach(() => {
        vi.stubEnv("CRON_SECRET", secret);
    });

    it("turns away calls without the right secret", async () => {
        expect((await call()).status).toBe(401);
        expect((await call("Bearer wrong")).status).toBe(401);
        expect((await call(`Bearer ${secret}x`)).status).toBe(401);
        vi.stubEnv("CRON_SECRET", "");
        expect((await call("Bearer ")).status).toBe(401);
        expect(await list_backups()).toEqual([]);
    });

    it("runs a scheduled backup and logs it", async () => {
        const response = await call(`Bearer ${secret}`);

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "created", id: "b_1" });
        expect((await list_backups())[0]).toMatchObject({ trigger: "scheduled", created_by: scheduled_actor });
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "backup_created", actor: "Daily schedule" });
    });

    it("runs once a day even if the schedule calls twice", async () => {
        expect(await run_scheduled_backup(now)).toMatchObject({ status: "created" });
        expect(await run_scheduled_backup(now + 5 * 60_000)).toEqual({ status: "skipped" });
        expect(await run_scheduled_backup(now + 24 * hour)).toMatchObject({ status: "created" });
        expect(await list_backups()).toHaveLength(2);
    });

    it("answers 500 when the backup fails, so the schedule shows a failed run", async () => {
        storage.failing = true;

        const response = await call(`Bearer ${secret}`);

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ status: "failed", error: "Backup failed: Storage is unreachable" });
    });
});

describe("backup storage", () => {
    it("uses Vercel Blob when a store is connected, and refuses the temporary disk on Vercel", async () => {
        use_backup_storage(undefined);
        vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_test_token");
        expect(backup_storage().name).toBe("Vercel Blob");

        vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
        vi.stubEnv("BLOB_STORE_ID", "");
        vi.stubEnv("VERCEL", "1");
        expect(() => backup_storage()).toThrow("Backup storage isn't set up");

        vi.stubEnv("VERCEL", "");
        expect(backup_storage().name).toBe("Local folder (.backups)");
    });

    it("saves, reads and deletes files in a local folder without overwriting", async () => {
        const folder = await mkdtemp(join(tmpdir(), "agap-backups-"));
        try {
            const local = folder_storage(folder);
            await local.put("a.sql.gz", new Uint8Array([1, 2, 3]));
            expect(await local.get("a.sql.gz")).toEqual(new Uint8Array([1, 2, 3]));
            await expect(local.put("a.sql.gz", new Uint8Array([4]))).rejects.toThrow();
            await local.remove("a.sql.gz");
            expect(await local.get("a.sql.gz")).toBeNull();
        } finally {
            await rm(folder, { recursive: true, force: true });
        }
    });
});

it("counts the demo accounts in each backup", async () => {
    const backup = await create_backup("IT Staff", now);
    expect(backup.users).toBe((await list_users()).length);
});
