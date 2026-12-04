import { Quick_links } from "@/components/admin/quick_links";
import { Health_cards } from "@/components/it/health_cards";
import { it_quick_links } from "@/components/it/it_quick_links";
import { Security_widgets } from "@/components/it/security_widgets";
import type { demo_user } from "@/lib/auth/demo_users";
import { get_it_overview } from "@/lib/it/overview";
import { View_shell } from "./view_shell";

export function It_staff_view({ user }: { user: demo_user }) {
    const overview = get_it_overview();

    return (
        <View_shell
            eyebrow="IT Staff"
            title={`Welcome, ${user.name}`}
            description="Keep the portal and its accounts running smoothly."
        >
            <Health_cards health={overview.health} />
            <Quick_links links={it_quick_links} />
            <Security_widgets overview={overview.security} />
        </View_shell>
    );
}
