import type { permission } from "@/lib/auth/permission_catalog";
import type { user_role } from "@/lib/auth/roles";

export type nav_item = {
    href: string;
    label: string;
    icon: string;
    // The page's own permission (see lib/auth/route_access.ts); the item hides when the role lacks it.
    permission?: permission;
    badge?: "notifications";
};

const dashboard: nav_item = { href: "/dashboard", label: "Dashboard", icon: "/nav/icon_dashboard.svg" };

// One menu per role, in the order of the Figma sidebars ("CDRRMO DASHBOARD", "SA - DASHBOARD", "IT - DASHBOARD").
export const role_menus: Record<user_role, nav_item[]> = {
    cdrrmo: [
        dashboard,
        { href: "/dashboard/weather", label: "Weather Monitoring", icon: "/nav/icon_weather.svg", permission: "weather.view" },
        { href: "/dashboard/announcements", label: "Announcements", icon: "/nav/icon_announcements.svg", permission: "announcements.draft" },
        { href: "/dashboard/reviews", label: "Review & Approval", icon: "/nav/icon_review.svg", permission: "announcements.review" },
        {
            href: "/dashboard/notifications",
            label: "Notifications",
            icon: "/nav/icon_notifications.svg",
            permission: "announcements.draft",
            badge: "notifications",
        },
        { href: "/dashboard/records", label: "Historical Records", icon: "/nav/icon_records.svg", permission: "records.export" },
    ],
    super_admin: [
        dashboard,
        { href: "/dashboard/users", label: "User Management", icon: "/nav/icon_users.svg", permission: "users.manage" },
        { href: "/dashboard/roles", label: "Roles & Permissions", icon: "/nav/icon_shield.svg", permission: "roles.manage" },
        { href: "/dashboard/records", label: "Historical Records", icon: "/nav/icon_records.svg", permission: "records.export" },
        { href: "/dashboard/activity", label: "System Activity", icon: "/nav/icon_activity.svg", permission: "system.logs" },
    ],
    it_staff: [
        dashboard,
        { href: "/dashboard/monitoring", label: "System Monitoring", icon: "/nav/icon_activity.svg", permission: "system.health" },
        // Figma's "Error Logs" slot: the app keeps sign-in and page logs here.
        { href: "/dashboard/logs", label: "User Logs", icon: "/nav/icon_warning.svg", permission: "system.logs" },
        { href: "/dashboard/security", label: "Security Logs", icon: "/nav/icon_shield.svg", permission: "system.logs" },
        { href: "/dashboard/access", label: "User Access", icon: "/nav/icon_users.svg", permission: "system.logs" },
        { href: "/dashboard/maintenance", label: "Maintenance", icon: "/nav/icon_maintenance.svg", permission: "system.maintenance" },
    ],
};

// Pages reached from inside another (an announcement, the account requests) keep their section's item lit.
const section_aliases: { prefix: string; section: string }[] = [
    { prefix: "/dashboard/advisories", section: "/dashboard/announcements" },
    { prefix: "/dashboard/requests", section: "/dashboard/users" },
];

export function active_href(pathname: string, items: nav_item[]): string | null {
    const alias = section_aliases.find((a) => pathname.startsWith(a.prefix));
    const path = alias ? alias.section : pathname;
    const match = items
        .filter((item) => path === item.href || (item.href !== "/dashboard" && path.startsWith(`${item.href}/`)))
        .sort((a, b) => b.href.length - a.href.length)[0];
    return match?.href ?? null;
}

// Header breadcrumb label for the current page.
const extra_titles: Record<string, string> = {
    "/dashboard/advisories": "Announcements",
    "/dashboard/requests": "Account Requests",
    "/dashboard/weather": "Weather Monitoring",
    "/dashboard/users": "User Management",
    "/dashboard/logs": "User Logs",
};

export function page_title(pathname: string, items: nav_item[]): string {
    const extra = Object.entries(extra_titles).find(([prefix]) => pathname.startsWith(prefix));
    if (extra) return extra[1];
    const href = active_href(pathname, items);
    return items.find((item) => item.href === href)?.label ?? "Dashboard";
}
