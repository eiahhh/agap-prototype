// An in-process Postgres for tests (PGlite), with the real migrations applied.
// Each test file gets a fresh database; reset_test_db() empties it between tests.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { use_db, type db_client } from "@/lib/db/client";

const migrations_dir = join(process.cwd(), "supabase/migrations");

function adapter(pg: Pick<PGlite, "query">): Omit<db_client, "transaction"> {
    return { query: async (text, params = []) => (await pg.query(text, params as unknown[])).rows as never };
}

export async function create_test_db(): Promise<{ pg: PGlite; client: db_client }> {
    const pg = new PGlite();
    for (const name of readdirSync(migrations_dir).filter((file) => file.endsWith(".sql")).sort()) {
        await pg.exec(readFileSync(join(migrations_dir, name), "utf8"));
    }
    const client: db_client = { ...adapter(pg), transaction: (fn) => pg.transaction((tx) => fn(adapter(tx))) };
    use_db(client);
    return { pg, client };
}

const tables = [
    "notification_reads", "notification_preferences", "notifications", "access_decisions", "sessions", "lockouts",
    "account_requests", "password_reset_requests", "role_permissions", "system_activity", "page_views",
    "maintenance", "backups", "advisories", "users", "weather_readings", "weather_days", "weather_status",
    "backup_runs", "request_samples", "server_errors", "service_checks",
];

export async function reset_test_db(pg: PGlite) {
    await pg.exec(`truncate ${tables.join(", ")} restart identity cascade`);
}
