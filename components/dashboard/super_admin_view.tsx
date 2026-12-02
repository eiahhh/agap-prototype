import { Summary_cards } from "@/components/admin/summary_cards";
import { count_signed_in_users } from "@/lib/admin/system_activity";
import { list_pending_account_requests } from "@/lib/auth/account_requests";
import { list_users, type demo_user } from "@/lib/auth/demo_users";
import { list_password_reset_requests } from "@/lib/auth/password_reset_requests";
import { View_shell } from "./view_shell";

export function Super_admin_view({ user }: { user: demo_user }) {
    return (
        <View_shell
            eyebrow="Super Administrator"
            title={`Welcome, ${user.name}`}
            description="Manage who can access the portal and keep an eye on what happens in it."
        >
            <Summary_cards
                summary={{
                    total_users: list_users().length,
                    pending_requests: list_pending_account_requests().length,
                    signed_in_users: count_signed_in_users(),
                    password_resets: list_password_reset_requests().length,
                }}
            />
        </View_shell>
    );
}
