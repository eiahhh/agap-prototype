import type { NextRequest } from "next/server";
import { record_activity } from "@/lib/admin/system_activity";
import { archive_tab_labels, archive_to_csv, filter_archive, parse_archive_filter, rows_for_tab } from "@/lib/admin/archive";
import { get_session } from "@/lib/auth/session";
import { has_permission } from "@/lib/auth/permissions";
import { find_session_user } from "@/lib/auth/session_user";
import { list_advisories } from "@/lib/cdrrmo/advisories";
import { manila_date } from "@/lib/cdrrmo/weather_history";

// Downloads the Super Admin archive tab that matches the page's filters (every page, not just the one shown).
// The proxy already checks the route; this checks again because route handlers can be called directly.
export async function GET(request: NextRequest) {
    const user = await find_session_user(await get_session());
    if (!user) return new Response("Sign in to download records.", { status: 401 });
    if (!await has_permission(user.role, "records.export")) {
        return new Response("Your role isn't allowed to download records.", { status: 403 });
    }

    const filter = parse_archive_filter(Object.fromEntries(request.nextUrl.searchParams));
    const rows = filter_archive(await rows_for_tab(filter.tab, await list_advisories()), filter);

    await record_activity({
        kind: "records_exported",
        actor: user.name,
        actor_id: user.id,
        detail: `${archive_tab_labels[filter.tab]} archive · ${rows.length} rows`,
    });
    return new Response(archive_to_csv(rows), {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="agap-${filter.tab}-${manila_date(Date.now())}.csv"`,
            "Cache-Control": "no-store",
        },
    });
}
