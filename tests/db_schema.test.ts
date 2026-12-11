// @vitest-environment node
import { describe, expect, it } from "vitest";
import { db, to_ms, to_timestamp } from "@/lib/db/client";

describe("database schema", () => {
    it("creates every table with row level security on", async () => {
        const rows = await db().query<{ tablename: string; rowsecurity: boolean }>(
            "select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename",
        );
        expect(rows.map((row) => row.tablename)).toEqual([
            "access_decisions", "account_requests", "advisories", "backup_runs", "backups", "lockouts", "maintenance", "notification_preferences",
            "notification_reads", "notifications", "page_views", "password_reset_requests", "request_samples", "role_permissions", "server_errors",
            "service_checks", "sessions", "system_activity", "users", "weather_days", "weather_readings", "weather_status",
        ]);
        expect(rows.every((row) => row.rowsecurity)).toBe(true);
    });

    it("refuses bad roles, statuses and mixed-case emails", async () => {
        const insert = (role: string, status: string, email: string) =>
            db().query("insert into users (id, email, password_hash, name, role, status) values ($1, $2, 'x', 'X', $3, $4)", ["u_x", email, role, status]);
        await expect(insert("admin", "active", "x@dasmarinas.gov.ph")).rejects.toThrow();
        await expect(insert("cdrrmo", "banned", "x@dasmarinas.gov.ph")).rejects.toThrow();
        await expect(insert("cdrrmo", "active", "X@dasmarinas.gov.ph")).rejects.toThrow();
    });

    it("stores 'locked until unlocked' as infinity and reads it back", async () => {
        await db().query("insert into lockouts (email, locked_until) values ('a@dasmarinas.gov.ph', $1)", [to_timestamp(Infinity)]);
        const [row] = await db().query<{ locked_until: unknown }>("select locked_until from lockouts where email = 'a@dasmarinas.gov.ph'");
        expect(to_ms(row.locked_until)).toBe(Infinity);
    });

    it("rolls back a failed transaction", async () => {
        await expect(
            db().transaction(async (tx) => {
                await tx.query("update maintenance set message = 'changed'");
                await tx.query("insert into maintenance (id, message) values (2, 'breaks the single-row rule')");
            }),
        ).rejects.toThrow();
        const [row] = await db().query<{ message: string }>("select message from maintenance");
        expect(row.message).not.toBe("changed");
    });
});
