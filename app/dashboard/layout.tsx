import Link from "next/link";
import { Suspense } from "react";
import { Agap_logo } from "@/components/login/agap_logo";
import { logout } from "@/app/login/actions";
import { require_user } from "@/lib/auth/current_user";
import { role_labels } from "@/lib/auth/demo_users";
import { get_permissions, type permission } from "@/lib/auth/permissions";
import { count_inbox_unread } from "@/lib/cdrrmo/notification_preferences";

// Each link shows only to roles holding the permission its page needs (see lib/auth/route_access.ts).
const nav_links: { href: string; label: string; permission: permission }[] = [
    { href: "/dashboard/weather", label: "Weather", permission: "weather.view" },
    { href: "/dashboard/announcements", label: "Announcements", permission: "announcements.draft" },
    { href: "/dashboard/reviews", label: "Reviews", permission: "announcements.review" },
    { href: "/dashboard/records", label: "Records", permission: "records.export" },
    { href: "/dashboard/notifications", label: "Notifications", permission: "announcements.draft" },
    { href: "/dashboard/requests", label: "Account requests", permission: "users.manage" },
    { href: "/dashboard/users", label: "Users", permission: "users.manage" },
    { href: "/dashboard/roles", label: "Roles", permission: "roles.manage" },
    { href: "/dashboard/monitoring", label: "Monitoring", permission: "system.health" },
    { href: "/dashboard/activity", label: "Activity", permission: "system.logs" },
    { href: "/dashboard/logs", label: "User logs", permission: "system.logs" },
    { href: "/dashboard/security", label: "Security", permission: "system.logs" },
    { href: "/dashboard/access", label: "Access", permission: "system.logs" },
    { href: "/dashboard/maintenance", label: "Maintenance", permission: "system.maintenance" },
];

// Shared shell for every /dashboard page: logo, nav, signed-in user and sign out.
export default function dashboard_layout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col bg-agap-mist">
            <header className="border-b-[0.8px] border-agap-line bg-agap-field">
                <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-4 px-6 py-3">
                    <Link href="/dashboard" aria-label="AGAP dashboard home">
                        <Agap_logo tone="dark" />
                    </Link>
                    <Suspense fallback={<p className="text-xs text-agap-muted">Loading your account…</p>}>
                        <Account_nav />
                    </Suspense>
                </div>
            </header>
            {children}
        </div>
    );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function Account_nav() {
    const user = await require_user();
    const permissions = (await get_permissions())[user.role];

    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <nav aria-label="Dashboard" className="min-w-0 max-w-full">
                <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold leading-[16.5px]">
                    <li>
                        <Link href="/dashboard" className="text-agap-700 hover:underline">
                            Dashboard
                        </Link>
                    </li>
                    {nav_links
                        .filter((link) => permissions.includes(link.permission))
                        .map((link) => (
                            <li key={link.href}>
                                {link.href === "/dashboard/notifications" ? (
                                    <Notifications_link user_id={user.id} />
                                ) : (
                                    <Link href={link.href} className="text-agap-700 hover:underline">
                                        {link.label}
                                    </Link>
                                )}
                            </li>
                        ))}
                </ul>
            </nav>

            <div className="text-right">
                <p className="text-xs font-medium text-agap-ink">{user.name}</p>
                <p className="text-[10px] leading-[15px] text-agap-muted">{role_labels[user.role]}</p>
            </div>

            <form action={logout}>
                <button
                    type="submit"
                    className="rounded-[10px] bg-agap-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-agap-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agap-700/40 focus-visible:ring-offset-2"
                >
                    Sign out
                </button>
            </form>
        </div>
    );
}

async function Notifications_link({ user_id }: { user_id: string }) {
    const unread = await count_inbox_unread(user_id);
    return (
        <Link href="/dashboard/notifications" className="inline-flex items-center gap-1.5 text-agap-700 hover:underline">
            Notifications
            {unread > 0 && (
                <span aria-label={`${unread} unread`} className="rounded-full bg-agap-700 px-1.5 py-px text-[9px] font-semibold text-white">
                    {unread}
                </span>
            )}
        </Link>
    );
}
