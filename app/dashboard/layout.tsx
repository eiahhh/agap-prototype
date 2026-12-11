import { cache, Suspense } from "react";
import { role_menus } from "@/components/dashboard/nav_items";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Top_header } from "@/components/dashboard/top_header";
import { require_user } from "@/lib/auth/current_user";
import { role_labels } from "@/lib/auth/demo_users";
import { get_permissions } from "@/lib/auth/permissions";
import { count_inbox_unread } from "@/lib/cdrrmo/notification_preferences";

// Signed-in user, their menu (filtered by what their role may open) and unread count, loaded once
// per request for both the sidebar and the header.
const load_shell = cache(async () => {
    const user = await require_user();
    const permissions = (await get_permissions())[user.role];
    const items = role_menus[user.role].filter((item) => !item.permission || permissions.includes(item.permission));
    const show_bell = items.some((item) => item.badge === "notifications");
    const unread = show_bell ? await count_inbox_unread(user.id) : 0;
    return { user, items, show_bell, unread, role_label: role_labels[user.role] };
});

// Shared shell for every /dashboard page, after the Figma dashboard frames: a 248px sidebar
// on the left and a 72px header above the page.
export default function dashboard_layout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col bg-agap-mist lg:flex-row">
            <Suspense fallback={<div className="border-b border-agap-line bg-white lg:h-screen lg:w-[248px] lg:shrink-0 lg:border-b-0 lg:border-r" />}>
                <Shell_sidebar />
            </Suspense>
            <div className="flex min-w-0 flex-1 flex-col">
                <Suspense
                    fallback={
                        <div className="flex h-[72px] items-center border-b border-agap-line bg-white px-[34px] text-xs text-agap-muted">
                            Loading your account…
                        </div>
                    }
                >
                    <Shell_header />
                </Suspense>
                {children}
            </div>
        </div>
    );
}

async function Shell_sidebar() {
    const { items, role_label, unread } = await load_shell();
    return <Sidebar items={items} role_label={role_label} unread={unread} />;
}

async function Shell_header() {
    const { user, items, role_label, unread, show_bell } = await load_shell();
    return <Top_header items={items} name={user.name} role_label={role_label} unread={unread} show_bell={show_bell} />;
}
