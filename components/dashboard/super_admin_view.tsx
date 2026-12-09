import { Quick_links } from "@/components/admin/quick_links";
import { Recent_activity } from "@/components/admin/recent_activity";
import { Recent_requests } from "@/components/admin/recent_requests";
import { Summary_cards } from "@/components/admin/summary_cards";
import { get_admin_overview } from "@/lib/admin/overview";
import type { demo_user } from "@/lib/auth/demo_users";
import { View_shell } from "./view_shell";

export async function Super_admin_view({ user }: { user: demo_user }) {
    const overview = await get_admin_overview();

    return (
        <View_shell
            eyebrow="Super Administrator"
            title={`Welcome, ${user.name}`}
            description="Manage who can access the portal and keep an eye on what happens in it."
        >
            <Summary_cards summary={overview.summary} />
            <Quick_links />

            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
                <div className="min-w-0">
                    <Recent_requests requests={overview.recent_requests} now={overview.now} />
                </div>
                <div className="min-w-0">
                    <Recent_activity entries={overview.recent_activity} now={overview.now} />
                </div>
            </div>
        </View_shell>
    );
}
