// Everything the Super Admin dashboard shows, read at one moment so every widget agrees on "now".

import { list_recent_activity, type system_activity_entry } from "./system_activity";
import { list_pending_account_requests, list_recent_account_requests, type account_request } from "@/lib/auth/account_requests";
import { list_users } from "@/lib/auth/demo_users";
import { list_password_reset_requests } from "@/lib/auth/password_reset_requests";
import { count_signed_in_users } from "@/lib/auth/sessions";

export type admin_overview = {
    now: number;
    summary: {
        total_users: number;
        pending_requests: number;
        signed_in_users: number;
        password_resets: number;
    };
    recent_requests: account_request[];
    recent_activity: system_activity_entry[];
};

export async function get_admin_overview(now = Date.now()): Promise<admin_overview> {
    return {
        now,
        summary: {
            total_users: (await list_users()).filter((user) => user.status === "active").length,
            pending_requests: (await list_pending_account_requests()).length,
            signed_in_users: await count_signed_in_users(now),
            password_resets: (await list_password_reset_requests()).length,
        },
        recent_requests: await list_recent_account_requests(5),
        recent_activity: await list_recent_activity(8),
    };
}
