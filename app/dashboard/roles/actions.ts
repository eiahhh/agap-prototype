"use server";

import { refresh } from "next/cache";
import { record_activity } from "@/lib/admin/system_activity";
import { require_permission } from "@/lib/auth/current_user";
import { is_user_role, role_labels, user_roles, type user_role } from "@/lib/auth/demo_users";
import { get_permissions, save_permissions, type permission_matrix } from "@/lib/auth/permissions";

export type save_permissions_state = {
    saved?: permission_matrix;
    error?: string;
};

// Checks for the roles permission again, since actions can be called directly with a POST.
// Takes the whole matrix as JSON: { role: [permission, ...] }.
export async function save_permissions_action(matrix_json: string): Promise<save_permissions_state> {
    const user = await require_permission("roles.manage");

    let parsed: unknown;
    try {
        parsed = JSON.parse(matrix_json);
    } catch {
        return { error: "The changes couldn't be read. Reload the page and try again." };
    }
    if (typeof parsed !== "object" || parsed === null) return { error: "The changes couldn't be read. Reload the page and try again." };

    const matrix: Partial<Record<user_role, string[]>> = {};
    for (const [role, keys] of Object.entries(parsed)) {
        if (!is_user_role(role) || !Array.isArray(keys) || !keys.every((key) => typeof key === "string")) {
            return { error: "The changes couldn't be read. Reload the page and try again." };
        }
        matrix[role] = keys;
    }
    if (!user_roles.every((role) => role in matrix)) {
        return { error: "The changes couldn't be read. Reload the page and try again." };
    }

    const before = await get_permissions();
    const saved = await save_permissions(matrix);
    const changed = user_roles.filter((role) => before[role].join() !== saved[role].join());
    await record_activity({
        kind: "permissions_updated",
        actor: user.name,
        actor_id: user.id,
        detail: changed.length > 0 ? changed.map((role) => role_labels[role]).join(", ") : "No changes",
    });
    refresh();
    return { saved };
}
