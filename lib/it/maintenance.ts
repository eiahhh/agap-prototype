// Maintenance state, stored as the single row of the maintenance table.
// No Next.js imports, so proxy.ts can use it.
//
// Maintenance mode (Figma "IT - M (TURNED ON)"): while it is on, people without the "Run maintenance
// tasks" permission (IT Staff by default) see the maintenance screen instead of the portal, and
// can't sign in. Whoever has the permission keeps working as normal.

import type { user_role } from "@/lib/auth/demo_users";
import { has_permission } from "@/lib/auth/permissions";
import { db, to_ms, to_timestamp } from "@/lib/db/client";

export const default_maintenance_message = "AGAP is undergoing scheduled maintenance. Please check back shortly.";
export const maintenance_message_max = 280;

export type maintenance_state = {
    is_on: boolean;
    message: string; // shown on the maintenance screen
    changed_at: number | null;
    changed_by: string | null; // name
};

export async function get_maintenance(): Promise<maintenance_state> {
    const [row] = await db().query("select is_on, message, changed_at, changed_by from maintenance where id = 1");
    if (!row) return { is_on: false, message: default_maintenance_message, changed_at: null, changed_by: null };
    return {
        is_on: Boolean(row.is_on),
        message: String(row.message),
        changed_at: row.changed_at === null ? null : to_ms(row.changed_at),
        changed_by: row.changed_by === null ? null : String(row.changed_by),
    };
}

export async function is_maintenance_on(): Promise<boolean> {
    return (await get_maintenance()).is_on;
}

// Low-level write. Rules and logging live in lib/it/maintenance_tasks.ts.
export async function set_maintenance(is_on: boolean, message: string, changed_by: string, now = Date.now()) {
    await db().query(
        `insert into maintenance (id, is_on, message, changed_at, changed_by) values (1, $1, $2, $3, $4)
         on conflict (id) do update set is_on = excluded.is_on, message = excluded.message,
             changed_at = excluded.changed_at, changed_by = excluded.changed_by`,
        [is_on, message.trim() || default_maintenance_message, to_timestamp(now), changed_by],
    );
}

// Who keeps access while maintenance mode is on.
export function can_bypass_maintenance(role: user_role): Promise<boolean> {
    return has_permission(role, "system.maintenance");
}
