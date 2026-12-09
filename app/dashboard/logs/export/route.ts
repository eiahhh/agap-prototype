import type { NextRequest } from "next/server";
import { record_activity } from "@/lib/admin/system_activity";
import { has_permission } from "@/lib/auth/permissions";
import { get_session } from "@/lib/auth/session";
import { find_session_user } from "@/lib/auth/session_user";
import { manila_date } from "@/lib/cdrrmo/weather_history";
import { filter_user_logs, list_user_logs, parse_user_log_filter, user_logs_to_csv } from "@/lib/it/user_logs";

// Downloads the user logs matching the page's filters (all pages) as a CSV file.
// The proxy already blocks other roles; this checks again because route handlers can be called directly.
export async function GET(request: NextRequest) {
    const user = await find_session_user(await get_session());
    if (!user) return new Response("Sign in to download user logs.", { status: 401 });
    if (!await has_permission(user.role, "system.logs")) {
        return new Response("Your role isn't allowed to download user logs.", { status: 403 });
    }

    const filter = parse_user_log_filter(Object.fromEntries(request.nextUrl.searchParams));
    const entries = filter_user_logs(await list_user_logs(), filter);

    await record_activity({ kind: "records_exported", actor: user.name, actor_id: user.id, detail: `User logs · ${entries.length} rows` });
    return new Response(user_logs_to_csv(entries), {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="agap-user-logs-${manila_date(Date.now())}.csv"`,
            "Cache-Control": "no-store",
        },
    });
}
