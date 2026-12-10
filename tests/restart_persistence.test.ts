// @vitest-environment node
// Data survives a server restart: write through the app, shut the database down, reopen the same
// files with freshly loaded app modules (nothing left in memory), and read everything back.

import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, it, vi } from "vitest";
import type { db_client } from "@/lib/db/client";
import { test_pg } from "./helpers/db_setup";

const data_dir = mkdtempSync(join(tmpdir(), "agap-restart-"));
let open_pg: PGlite | null = null;

afterEach(async () => {
    await open_pg?.close();
    open_pg = null;
    rmSync(data_dir, { recursive: true, force: true });
    // Hand the shared test database back to the other tests.
    const { use_db } = await import("@/lib/db/client");
    use_db(client_for(test_pg()));
});

function client_for(pg: PGlite): db_client {
    const adapter = (runner: Pick<PGlite, "query">) => ({
        query: async (text: string, params: readonly unknown[] = []) => (await runner.query(text, params as unknown[])).rows as never,
    });
    return { ...adapter(pg), transaction: (fn) => pg.transaction((tx) => fn(adapter(tx))) };
}

// One "server start": open the database files and load the app's modules fresh.
async function start_server(migrate: boolean) {
    vi.resetModules();
    const pg = new PGlite(data_dir);
    if (migrate) {
        const dir = join(process.cwd(), "supabase/migrations");
        for (const name of readdirSync(dir).filter((file) => file.endsWith(".sql")).sort()) {
            await pg.exec(readFileSync(join(dir, name), "utf8"));
        }
    }
    open_pg = pg;
    const { use_db } = await import("@/lib/db/client");
    use_db(client_for(pg));
    return {
        users: await import("@/lib/auth/demo_users"),
        permissions: await import("@/lib/auth/permissions"),
        sessions: await import("@/lib/auth/sessions"),
        lockout: await import("@/lib/auth/lockout"),
        advisories: await import("@/lib/cdrrmo/advisories"),
        notifications: await import("@/lib/cdrrmo/notifications"),
        activity: await import("@/lib/admin/system_activity"),
        maintenance: await import("@/lib/it/maintenance"),
        seed: await import("@/lib/db/seed"),
    };
}

async function stop_server() {
    await open_pg?.close();
    open_pg = null;
}

it("keeps users, passwords, permissions, sessions, announcements, notifications, logs and settings after a restart", async () => {
    const now = Date.now();
    let app = await start_server(true);
    await app.seed.seed_users();
    await app.seed.seed_permissions();
    await app.seed.seed_maintenance();

    const user = await app.users.add_user({
        email: "restart.check@cdrrmo.gov.ph",
        password: "Restart@2026",
        name: "Restart Check",
        role: "cdrrmo",
        employee_id: "EMP-9001",
        status: "active",
    }, now);
    expect(user).not.toBeNull();
    const user_id = user!.id;

    const matrix = await app.permissions.get_permissions();
    await app.permissions.save_permissions({ ...matrix, it_staff: [...matrix.it_staff, "announcements.draft"] });

    const session_id = await app.sessions.open_session({ user_id, user_agent: "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0", ip: "112.205.14.9", expires_at: now + 3_600_000 }, now);
    await app.lockout.lock_email("locked.out@cdrrmo.gov.ph");

    const advisory = await app.advisories.create_advisory(
        { title: "Restart check advisory", level: "all", coverage: "All of Dasmariñas", message: "Classes are suspended." },
        user_id,
        now,
    );
    const notification = await app.notifications.add_notification({ kind: "system", title: "Restart check", body: "Still here after a restart." }, now);
    await app.activity.record_activity({ kind: "signed_in", actor: "Restart Check", actor_id: user_id, ip: "112.205.14.9" }, now);
    await app.maintenance.set_maintenance(true, "Restart check maintenance", user_id, now);

    await stop_server();
    app = await start_server(false);

    const stored = await app.users.find_user_by_credentials("restart.check@cdrrmo.gov.ph", "Restart@2026");
    expect(stored?.id).toBe(user_id);
    expect(await app.users.find_user_by_credentials("restart.check@cdrrmo.gov.ph", "wrong")).toBeNull();
    expect(await app.users.find_user_by_credentials("admin@cdrrmo.gov.ph", "Admin@2026")).not.toBeNull();
    const raw = await open_pg!.query<{ password_hash: string }>("select password_hash from users where id = $1", [user_id]);
    expect(raw.rows[0].password_hash).not.toContain("Restart@2026");

    expect((await app.permissions.get_permissions()).it_staff).toContain("announcements.draft");
    expect((await app.sessions.find_open_session(session_id, now))?.user_id).toBe(user_id);
    expect(await app.lockout.is_locked_until_unlocked("locked.out@cdrrmo.gov.ph")).toBe(true);
    expect((await app.advisories.find_advisory(advisory.id))?.title).toBe("Restart check advisory");
    expect((await app.notifications.list_notifications(user_id)).map((item) => item.id)).toContain(notification.id);
    expect((await app.activity.list_all_activity()).some((entry) => entry.actor_id === user_id && entry.kind === "signed_in")).toBe(true);
    expect(await app.maintenance.get_maintenance()).toMatchObject({ is_on: true, message: "Restart check maintenance" });
}, 60_000);
