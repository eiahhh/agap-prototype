import { user_roles, type user_role } from "./demo_users";
import { roles_with, type permission } from "./permissions";

// The permission each protected route needs. The longest matching prefix wins,
// so /dashboard/requests is checked before /dashboard. Which roles hold each permission is set
// on the Roles & Permissions page. No Next.js imports, so proxy.ts can use it.
export const route_permissions: Record<string, permission | null> = {
    "/dashboard": null, // every signed-in role has a dashboard
    "/dashboard/requests": "users.manage",
    "/dashboard/users": "users.manage",
    "/dashboard/roles": "roles.manage",
    "/dashboard/advisories": "announcements.draft",
    "/dashboard/announcements": "announcements.draft",
    "/dashboard/notifications": "announcements.draft",
    "/dashboard/reviews": "announcements.review",
    "/dashboard/weather": "weather.view",
    "/dashboard/records": "records.export",
    "/dashboard/activity": "system.logs",
    "/dashboard/monitoring": "system.health",
    "/dashboard/logs": "system.logs",
    "/dashboard/security": "system.logs",
    "/dashboard/access": "system.logs",
    "/dashboard/maintenance": "system.maintenance",
};

function matches_prefix(pathname: string, prefix: string): boolean {
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// The permission a path needs: null for a route every role may open, undefined for a public path.
export function permission_for(pathname: string): permission | null | undefined {
    const prefix = Object.keys(route_permissions)
        .filter((candidate) => matches_prefix(pathname, candidate))
        .sort((a, b) => b.length - a.length)[0];
    return prefix ? route_permissions[prefix] : undefined;
}

// Roles allowed on this path right now, or null when the path is public.
export async function allowed_roles_for(pathname: string): Promise<readonly user_role[] | null> {
    const needed = permission_for(pathname);
    if (needed === undefined) return null;
    return needed === null ? user_roles : await roles_with(needed);
}
