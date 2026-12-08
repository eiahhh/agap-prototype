// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { db, to_ms, to_timestamp } from "@/lib/db/client";
import { create_test_db } from "./helpers/test_db";

let pg: PGlite;
beforeAll(async () => ({ pg } = await create_test_db()));
afterAll(async () => pg.close());

describe("database schema", () => {
    it("creates every table with row level security on", async () => {
        const rows = await db().query<{ tablename: string; rowsecurity: boolean }>(
            "select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename",
        );
        expect(rows.map((row) => row.tablename)).toEqual([
            "access_decisions", "account_requests", "advisories", "backups", "lockouts", "maintenance", "notification_preferences",
            "notification_reads", "notifications", "page_views", "password_reset_requests", "role_permissions", "sessions",
            "system_activity", "users",
        ]);
        expect(rows.every((row) => row.rowsecurity)).toBe(true);
    });

    it("refuses bad roles, statuses and mixed-case emails", async () => {
        const insert = (role: string, status: string, email: string) =>
            db().query("insert into users (id, email, password_hash, name, role, status) values ($1, $2, 'x', 'X', $3, $4)", ["u_x", email, role, status]);
        await expect(insert("admin", "active", "x@imus.gov.ph")).rejects.toThrow();
        await expect(insert("cdrrmo", "banned", "x@imus.gov.ph")).rejects.toThrow();
        await expect(insert("cdrrmo", "active", "X@imus.gov.ph")).rejects.toThrow();
    });

    it("stores 'locked until unlocked' as infinity and reads it back", async () => {
        await db().query("insert into lockouts (email, locked_until) values ('a@imus.gov.ph', $1)", [to_timestamp(Infinity)]);
        const [row] = await db().query<{ locked_until: unknown }>("select locked_until from lockouts");
        expect(to_ms(row.locked_until)).toBe(Infinity);
    });

    it("rolls back a failed transaction", async () => {
        await expect(
            db().transaction(async (tx) => {
                await tx.query("insert into maintenance (message) values ('one')");
                await tx.query("insert into maintenance (id, message) values (2, 'breaks the single-row rule')");
            }),
        ).rejects.toThrow();
        expect(await db().query("select * from maintenance")).toHaveLength(0);
    });
});
