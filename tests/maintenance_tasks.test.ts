// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookie_jar, redirect_mock, refresh_mock } = await vi.hoisted(async () => {
    const { create_cookie_jar, create_redirect_mock } = await import("./helpers/mock_next");
    const { vi } = await import("vitest");
    return { cookie_jar: create_cookie_jar(), redirect_mock: create_redirect_mock(), refresh_mock: vi.fn() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api, headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: redirect_mock }));
vi.mock("next/cache", () => ({ refresh: refresh_mock }));

import { restore_backup_action, run_backup_action, set_maintenance_action } from "@/app/dashboard/maintenance/actions";
import { list_all_activity } from "@/lib/admin/system_activity";
import { add_user, change_user_status, find_user_by_email, list_users, type user_role } from "@/lib/auth/demo_users";
import { get_permissions, has_permission, save_permissions } from "@/lib/auth/permissions";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { advisory_levels, create_advisory, list_advisories, reset_advisories } from "@/lib/cdrrmo/advisories";
import { backup_retention, create_backup, format_backup_size, get_backup_status, list_backups } from "@/lib/it/backups";
import { default_maintenance_message, get_maintenance, maintenance_message_max } from "@/lib/it/maintenance";

const later = Date.now() + 3_600_000;
const ids: Record<user_role, string> = { cdrrmo: "u_cdrrmo", super_admin: "u_admin", it_staff: "u_it" };

async function sign_in_as(role: user_role) {
    cookie_jar.store.set(session_cookie_name, { value: await sign_session({ user_id: ids[role], role, expires_at: later }) });
}

const kinds = async () => (await list_all_activity()).map((entry) => entry.kind);

beforeEach(async () => {
    cookie_jar.store.clear();
    redirect_mock.mockClear();
    refresh_mock.mockClear();
    await sign_in_as("it_staff");
});

afterEach(async () => {
    await reset_advisories();
});

describe("maintenance mode toggle", () => {
    it("turns on with the custom message and logs who did it", async () => {
        expect(await set_maintenance_action(true, "  Database upgrade until 3 AM.  ")).toEqual({
            notice: "Maintenance mode is on. Only IT Staff can use the portal." });
        expect(await get_maintenance()).toMatchObject({ is_on: true, message: "Database upgrade until 3 AM.", changed_by: "IT Staff" });
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "maintenance_started", actor: "IT Staff", detail: "Database upgrade until 3 AM." });
        expect(refresh_mock).toHaveBeenCalled();
    });

    it("uses the default message when none is given", async () => {
        await set_maintenance_action(true, "");
        expect((await get_maintenance()).message).toBe(default_maintenance_message);
    });

    it("updates the message while it stays on, and turns off", async () => {
        await set_maintenance_action(true, "Back at 3 AM.");
        expect(await set_maintenance_action(true, "Back at 4 AM.")).toEqual({ notice: "Maintenance message updated" });
        expect((await get_maintenance()).message).toBe("Back at 4 AM.");

        expect(await set_maintenance_action(false, "Back at 4 AM.")).toEqual({ notice: "Maintenance mode is off. The portal is live." });
        expect((await get_maintenance()).is_on).toBe(false);
        expect(await kinds()).toEqual(["maintenance_started", "maintenance_message_updated", "maintenance_ended"]);
    });

    it("refuses a message that is too long, or a change that changes nothing", async () => {
        expect(await set_maintenance_action(true, "x".repeat(maintenance_message_max + 1))).toEqual({
            error: `Keep the message under ${maintenance_message_max} characters.` });
        expect(await set_maintenance_action(false, "")).toEqual({ error: "Nothing to change." });
        expect((await get_maintenance()).is_on).toBe(false);
        expect(await list_all_activity()).toHaveLength(0);
    });

    it("refuses roles without Run maintenance tasks", async () => {
        await sign_in_as("cdrrmo");
        await expect(set_maintenance_action(true, "")).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        await sign_in_as("super_admin");
        await expect(set_maintenance_action(true, "")).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        cookie_jar.store.clear();
        await expect(set_maintenance_action(true, "")).rejects.toThrow("NEXT_REDIRECT:/login");
        expect((await get_maintenance()).is_on).toBe(false);
    });
});

describe("backups", () => {
    it("dumps the database to backup storage and lists the newest first", async () => {
        const now = Date.now();
        await create_backup("IT Staff", now - 60_000);
        expect(await run_backup_action()).toEqual({ notice: "Backup complete: saved to Test storage" });

        const [newest, older] = await list_backups();
        expect(newest).toMatchObject({ id: "b_2", created_by: "IT Staff", users: (await list_users()).length, announcements: (await list_advisories()).length, restored_at: null });
        expect(newest.size_bytes).toBeGreaterThan(0);
        expect(older.id).toBe("b_1");
        expect(newest).toMatchObject({ storage: "Test storage", trigger: "manual", file: expect.stringMatching(/^agap-.*-b_2\.sql\.gz$/) });
        expect(newest.tables).toBeGreaterThan(10);
        expect((await list_all_activity()).at(-1)).toMatchObject({ kind: "backup_created", detail: expect.stringMatching(/^b_2 · \d+ tables, \d+ rows · .+ · Test storage$/) });
        expect((await get_backup_status()).health).toBe("healthy");
    });

    it("keeps only the newest backups", async () => {
        for (let index = 0; index < backup_retention + 3; index++) await create_backup("IT Staff", index);
        expect(await list_backups()).toHaveLength(backup_retention);
        expect((await list_backups()).at(-1)?.id).toBe("b_4");
    });

    it("reports health from the age of the newest backup", async () => {
        const now = Date.now();
        expect((await get_backup_status(now)).health).toBe("none");
        await create_backup("IT Staff", now - 27 * 3_600_000);
        expect((await get_backup_status(now)).health).toBe("overdue");
    });

    it("formats sizes", async () => {
        expect(format_backup_size(512)).toBe("512 B");
        expect(format_backup_size(48_000)).toBe("47 KB");
        expect(format_backup_size(3_400_000)).toBe("3.2 MB");
    });

    it("refuses roles without Run maintenance tasks", async () => {
        await sign_in_as("super_admin");
        await expect(run_backup_action()).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        expect(await list_backups()).toHaveLength(0);
    });
});

describe("restore", () => {
    it("puts back accounts, permissions and announcements from the backup", async () => {
        const backup = await create_backup("IT Staff");
        await add_user({ name: "Later Hire", email: "later@cdrrmo.gov.ph", role: "cdrrmo", employee_id: "", password: "Later@2026" });
        await change_user_status((await find_user_by_email("head@cdrrmo.gov.ph"))!, "deactivated");
        await save_permissions({ ...(await get_permissions()), cdrrmo: [] });
        await create_advisory({ title: "After the backup", level: advisory_levels[0], coverage: "Citywide", message: "Gone after restore" }, "u_cdrrmo");

        await set_maintenance_action(true, "");
        expect(await restore_backup_action(backup.id)).toMatchObject({ notice: expect.stringMatching(/^Restored the backup from /) });

        expect(await find_user_by_email("later@cdrrmo.gov.ph")).toBeNull();
        expect((await find_user_by_email("head@cdrrmo.gov.ph"))?.status).toBe("active");
        expect(await has_permission("cdrrmo", "weather.view")).toBe(true);
        expect((await list_advisories()).some((item) => item.title === "After the backup")).toBe(false);
        expect((await list_backups())[0].restored_at).not.toBeNull();
        expect((await list_all_activity()).at(-1)?.kind).toBe("backup_restored");
    });

    it("keeps the backup unchanged when restored data is edited afterwards", async () => {
        const backup = await create_backup("IT Staff");
        await set_maintenance_action(true, "");
        await restore_backup_action(backup.id);
        await change_user_status((await find_user_by_email("head@cdrrmo.gov.ph"))!, "deactivated");

        await restore_backup_action(backup.id);
        expect((await find_user_by_email("head@cdrrmo.gov.ph"))?.status).toBe("active");
    });

    it("only restores while maintenance mode is on", async () => {
        const backup = await create_backup("IT Staff");
        await add_user({ name: "Later Hire", email: "later@cdrrmo.gov.ph", role: "cdrrmo", employee_id: "", password: "Later@2026" });

        expect(await restore_backup_action(backup.id)).toEqual({
            error: "Turn on maintenance mode before restoring, so nobody is working while the data changes." });
        expect(await find_user_by_email("later@cdrrmo.gov.ph")).not.toBeNull();
    });

    it("refuses an unknown backup and roles without Run maintenance tasks", async () => {
        const backup = await create_backup("IT Staff");
        await set_maintenance_action(true, "");
        expect(await restore_backup_action("b_99")).toEqual({ error: "That backup no longer exists." });

        await sign_in_as("cdrrmo");
        await expect(restore_backup_action(backup.id)).rejects.toThrow("NEXT_REDIRECT:/unauthorized");
        expect((await list_backups())[0].restored_at).toBeNull();
    });
});
