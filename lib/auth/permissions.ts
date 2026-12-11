// The permission matrix, stored in the role_permissions table (one row per granted permission).
// No Next.js imports, so proxy.ts can use it.
//
// What each role may see and do. The Super Admin edits this on the Roles & Permissions page,
// and both the proxy (route access) and the page guards read it.

import { db, type db_runner } from "@/lib/db/client";
import { clone_matrix, is_locked, normalize_matrix, type permission, type permission_matrix } from "./permission_catalog";
import { user_roles, type user_role } from "./roles";

export * from "./permission_catalog";

export async function get_permissions(): Promise<permission_matrix> {
    const rows = await db().query<{ role: user_role; permission: string }>("select role, permission from role_permissions");
    const granted: Partial<Record<user_role, string[]>> = {};
    for (const row of rows) (granted[row.role] ??= []).push(row.permission);
    return normalize_matrix(granted);
}

export async function has_permission(role: user_role, key: permission): Promise<boolean> {
    if (is_locked(role, key)) return true;
    const rows = await db().query("select 1 from role_permissions where role = $1 and permission = $2", [role, key]);
    return rows.length > 0;
}

export async function roles_with(key: permission): Promise<user_role[]> {
    const matrix = await get_permissions();
    return user_roles.filter((role) => matrix[role].includes(key));
}

// Replaces the whole matrix in one transaction. Returns what was actually saved (locked permissions stay on).
export async function save_permissions(
    matrix: Partial<Record<user_role, readonly string[]>>,
    tx: db_runner | null = null,
): Promise<permission_matrix> {
    const normalized = normalize_matrix(matrix);
    const write = async (runner: db_runner) => {
        await runner.query("delete from role_permissions");
        for (const role of user_roles) {
            for (const key of normalized[role]) await runner.query("insert into role_permissions (role, permission) values ($1, $2)", [role, key]);
        }
    };
    if (tx) await write(tx);
    else await db().transaction(write);
    return clone_matrix(normalized);
}
