// The permissions a role can hold, their labels and the defaults. No server imports, so browser
// components (the Roles & Permissions editor) can use it too.

import { user_roles, type user_role } from "./roles";

export const permission_groups = [
    {
        label: "Announcements",
        permissions: [
            { key: "announcements.draft", label: "Prepare drafts", description: "Create and edit announcement drafts" },
            { key: "announcements.review", label: "Approve or reject", description: "Make the authorized review decision" },
            { key: "announcements.publish", label: "Publish announcements", description: "Release approved announcements publicly" },
        ],
    },
    {
        label: "Monitoring",
        permissions: [
            { key: "weather.view", label: "View weather monitoring", description: "See observations and history" },
            { key: "system.health", label: "View system health", description: "Service status and performance" },
            { key: "system.logs", label: "View error and security logs", description: "Technical and security event logs" },
        ],
    },
    {
        label: "Administration",
        permissions: [
            { key: "users.manage", label: "Manage user accounts", description: "Create, activate, and deactivate users" },
            { key: "roles.manage", label: "Manage roles and permissions", description: "Edit this permission matrix" },
            { key: "system.maintenance", label: "Run maintenance tasks", description: "Backups and maintenance windows" },
            { key: "records.export", label: "Export historical records", description: "Download archived records" },
        ],
    },
] as const;

export type permission = (typeof permission_groups)[number]["permissions"][number]["key"];

export const all_permissions: readonly permission[] = permission_groups.flatMap((group) => group.permissions.map((item) => item.key));

export function is_permission(value: unknown): value is permission {
    return typeof value === "string" && (all_permissions as readonly string[]).includes(value);
}

export type permission_matrix = Record<user_role, readonly permission[]>;

// Always on for the Super Admin, so the portal can't be left with nobody able to manage access.
export const locked_permissions: Partial<Record<user_role, readonly permission[]>> = {
    super_admin: ["users.manage", "roles.manage"],
};

export function is_locked(role: user_role, key: permission): boolean {
    return locked_permissions[role]?.includes(key) ?? false;
}

// Defaults from the Figma "SA - ROLES AND PERMISSION" frame.
export const default_permissions: permission_matrix = {
    cdrrmo: ["announcements.draft", "announcements.review", "announcements.publish", "weather.view", "records.export"],
    super_admin: ["weather.view", "system.health", "system.logs", "users.manage", "roles.manage", "records.export"],
    it_staff: ["weather.view", "system.health", "system.logs", "system.maintenance"],
};

export function clone_matrix(matrix: permission_matrix): permission_matrix {
    return Object.fromEntries(user_roles.map((role) => [role, [...matrix[role]]])) as unknown as permission_matrix;
}

// Keeps only known permissions, in a stable order, and adds the locked ones back.
export function normalize_matrix(matrix: Partial<Record<user_role, readonly string[]>>): permission_matrix {
    return Object.fromEntries(
        user_roles.map((role) => {
            const granted = new Set<string>([...(matrix[role] ?? []), ...(locked_permissions[role] ?? [])]);
            return [role, all_permissions.filter((key) => granted.has(key))];
        }),
    ) as unknown as permission_matrix;
}
