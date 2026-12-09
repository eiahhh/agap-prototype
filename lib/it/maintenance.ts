// PROTOTYPE ONLY: maintenance state is kept in server memory and clears on restart.
// No Next.js imports, so proxy.ts can use it.
//
// Maintenance mode (Figma "IT - M (TURNED ON)"): while it is on, people without the "Run maintenance
// tasks" permission (IT Staff by default) see the maintenance screen instead of the portal, and
// can't sign in. Whoever has the permission keeps working as normal.

import type { user_role } from "@/lib/auth/demo_users";
import { has_permission } from "@/lib/auth/permissions";

export const default_maintenance_message = "AGAP is undergoing scheduled maintenance. Please check back shortly.";
export const maintenance_message_max = 280;

export type maintenance_state = {
    is_on: boolean;
    message: string; // shown on the maintenance screen
    changed_at: number | null;
    changed_by: string | null; // name
};

// On globalThis so the proxy, pages and actions share one state (see shared_stores.test.ts).
const global_store = globalThis as typeof globalThis & { __agap_maintenance?: maintenance_state };

function state(): maintenance_state {
    global_store.__agap_maintenance ??= { is_on: false, message: default_maintenance_message, changed_at: null, changed_by: null };
    return global_store.__agap_maintenance;
}

export function get_maintenance(): Readonly<maintenance_state> {
    return state();
}

export function is_maintenance_on(): boolean {
    return state().is_on;
}

// Low-level write. Rules and logging live in lib/it/maintenance_actions.ts.
export function set_maintenance(is_on: boolean, message: string, changed_by: string, now = Date.now()) {
    const current = state();
    current.is_on = is_on;
    current.message = message.trim() || default_maintenance_message;
    current.changed_at = now;
    current.changed_by = changed_by;
}

// Who keeps access while maintenance mode is on.
export function can_bypass_maintenance(role: user_role): boolean {
    return has_permission(role, "system.maintenance");
}

// Test helper.
export function reset_maintenance() {
    global_store.__agap_maintenance = undefined;
}
