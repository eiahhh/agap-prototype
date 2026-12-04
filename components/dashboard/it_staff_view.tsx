import { Health_cards } from "@/components/it/health_cards";
import type { demo_user } from "@/lib/auth/demo_users";
import { get_system_health } from "@/lib/it/system_health";
import { View_shell } from "./view_shell";

export function It_staff_view({ user }: { user: demo_user }) {
    const health = get_system_health();

    return (
        <View_shell
            eyebrow="IT Staff"
            title={`Welcome, ${user.name}`}
            description="Keep the portal and its accounts running smoothly."
        >
            <Health_cards health={health} />
        </View_shell>
    );
}
