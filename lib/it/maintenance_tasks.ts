// The IT Staff actions on the Maintenance page (Figma "IT - MAINTENANCE"): maintenance mode with a
// custom message, backups and restores. Each one is checked here and logged to system activity.

import { record_activity } from "@/lib/admin/system_activity";
import { find_user_by_id } from "@/lib/auth/demo_users";
import { backup_error, create_backup, find_backup, format_backup_size, get_backup_status, list_backups, restore_backup } from "./backups";
import { get_maintenance, maintenance_message_max, set_maintenance } from "./maintenance";

// "Dec 8, 2:00 AM", Manila time.
const backup_time = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
export function format_backup_time(at: number): string {
    return backup_time.format(at);
}

export type maintenance_error = "message_too_long" | "no_change" | "not_found" | "needs_maintenance_mode";

export const maintenance_error_messages: Record<maintenance_error, string> = {
    message_too_long: `Keep the message under ${maintenance_message_max} characters.`,
    no_change: "Nothing to change.",
    not_found: "That backup no longer exists.",
    needs_maintenance_mode: "Turn on maintenance mode before restoring, so nobody is working while the data changes.",
};

// failed: a backup or restore that went wrong, with the reason to show.
export type maintenance_result = { ok: true; notice: string } | { ok: false; error: maintenance_error } | { ok: false; error: "failed"; message: string };

async function actor_name(actor_id: string): Promise<string> {
    return (await find_user_by_id(actor_id))?.name ?? "IT Staff";
}

// Turns maintenance mode on or off, or updates the message while it stays on.
export async function change_maintenance(is_on: boolean, message: string, actor_id: string, now = Date.now()): Promise<maintenance_result> {
    const text = message.trim();
    if (text.length > maintenance_message_max) return { ok: false, error: "message_too_long" };
    const current = await get_maintenance();
    const actor = await actor_name(actor_id);

    if (current.is_on === is_on) {
        if (!is_on || text === current.message) return { ok: false, error: "no_change" };
        await set_maintenance(true, text, actor, now);
        await record_activity({ kind: "maintenance_message_updated", actor, actor_id, detail: (await get_maintenance()).message }, now);
        return { ok: true, notice: "Maintenance message updated" };
    }

    await set_maintenance(is_on, is_on ? text : current.message, actor, now);
    await record_activity(
        { kind: is_on ? "maintenance_started" : "maintenance_ended", actor, actor_id, detail: is_on ? (await get_maintenance()).message : undefined },
        now,
    );
    return { ok: true, notice: is_on ? "Maintenance mode is on. Only IT Staff can use the portal." : "Maintenance mode is off. The portal is live." };
}

function backup_detail(backup: Awaited<ReturnType<typeof create_backup>>): string {
    return `${backup.id} · ${backup.tables} tables, ${backup.rows} rows · ${format_backup_size(backup.size_bytes)} · ${backup.storage}`;
}

export async function run_backup(actor_id: string, now = Date.now()): Promise<maintenance_result> {
    const actor = await actor_name(actor_id);
    try {
        const backup = await create_backup(actor, now);
        await record_activity({ kind: "backup_created", actor, actor_id, detail: backup_detail(backup) }, now);
        return { ok: true, notice: `Backup complete: saved to ${backup.storage}` };
    } catch (error) {
        if (error instanceof backup_error) return { ok: false, error: "failed", message: error.message };
        throw error;
    }
}

// The daily backup (app/api/backups/daily/route.ts). Skipped when one already ran in the last 20 hours,
// because a schedule can deliver the same run twice.
export async function run_scheduled_backup(now = Date.now()): Promise<{ status: "created"; id: string } | { status: "skipped" } | { status: "failed"; error: string }> {
    const latest = (await list_backups()).find((item) => item.trigger === "scheduled");
    if (latest && now - latest.created_at < 20 * 60 * 60 * 1000) return { status: "skipped" };
    try {
        const backup = await create_backup(scheduled_actor, now, "scheduled");
        await record_activity({ kind: "backup_created", actor: scheduled_actor, detail: backup_detail(backup) }, now);
        return { status: "created", id: backup.id };
    } catch (error) {
        if (error instanceof backup_error) return { status: "failed", error: error.message };
        throw error;
    }
}

export const scheduled_actor = "Daily schedule";

// Only while maintenance mode is on: a restore rewinds accounts and announcements under people's feet.
export async function restore_from_backup(backup_id: string, actor_id: string, now = Date.now()): Promise<maintenance_result> {
    const backup = await find_backup(backup_id);
    if (!backup) return { ok: false, error: "not_found" };
    if (!(await get_maintenance()).is_on) return { ok: false, error: "needs_maintenance_mode" };
    try {
        if (!(await restore_backup(backup_id, now))) return { ok: false, error: "not_found" };
    } catch (error) {
        if (error instanceof backup_error) return { ok: false, error: "failed", message: error.message };
        throw error;
    }
    const actor = await actor_name(actor_id);
    await record_activity({ kind: "backup_restored", actor, actor_id, detail: `${backup.id} · from ${format_backup_time(backup.created_at)}` }, now);
    return { ok: true, notice: `Restored the backup from ${format_backup_time(backup.created_at)}` };
}

// Everything the Maintenance page shows, read at one moment.
export async function get_maintenance_view(now = Date.now()) {
    return { now, maintenance: await get_maintenance(), backups: await list_backups(), status: await get_backup_status(now) };
}
