"use server";

import { refresh } from "next/cache";
import { require_permission } from "@/lib/auth/current_user";
import {
    change_maintenance,
    maintenance_error_messages,
    restore_from_backup,
    run_backup,
    type maintenance_result,
} from "@/lib/it/maintenance_tasks";

// Actions can be called directly with a POST, not only from the page, so each one checks the
// "Run maintenance tasks" permission again instead of trusting the page.

export type maintenance_action_state = { error?: string; notice?: string };

function to_state(result: maintenance_result): maintenance_action_state {
    if (!result.ok) return { error: result.error === "failed" ? result.message : maintenance_error_messages[result.error] };
    refresh();
    return { notice: result.notice };
}

export async function set_maintenance_action(is_on: boolean, message: string): Promise<maintenance_action_state> {
    const staff = await require_permission("system.maintenance");
    return to_state(await change_maintenance(is_on, typeof message === "string" ? message : "", staff.id));
}

export async function run_backup_action(): Promise<maintenance_action_state> {
    const staff = await require_permission("system.maintenance");
    return to_state(await run_backup(staff.id));
}

export async function restore_backup_action(backup_id: string): Promise<maintenance_action_state> {
    const staff = await require_permission("system.maintenance");
    return to_state(await restore_from_backup(String(backup_id), staff.id));
}
