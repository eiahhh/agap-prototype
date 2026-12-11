// Page visits by signed-in users, stored in the page_views table. No Next.js imports, so proxy.ts can use it.

import { db, to_ms, to_timestamp } from "@/lib/db/client";

export type page_view = {
    id: number;
    at: number;
    user_id: string;
    path: string;
};

// A user reopening the same page within this window is one visit (covers auto-refresh and back/forward).
export const repeat_window_ms = 5 * 60_000;
// The user logs read the newest visits; older ones stay in the table.
const max_views = 5_000;

// Router prefetches, server actions and dev reloads aren't someone opening a page.
export function is_page_visit(method: string, headers: Headers): boolean {
    if (method !== "GET") return false;
    for (const name of ["next-router-prefetch", "next-router-segment-prefetch", "next-action", "next-hmr-refresh"]) {
        if (headers.has(name)) return false;
    }
    const purpose = `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""}`.toLowerCase();
    return !purpose.includes("prefetch");
}

// Returns false when it was a repeat of the same user's last visit to this page.
export async function record_page_view(user_id: string, path: string, at = Date.now()): Promise<boolean> {
    const [last] = await db().query<{ path: string; at: unknown }>(
        "select path, at from page_views where user_id = $1 order by at desc, id desc limit 1",
        [user_id],
    );
    if (last && last.path === path && at - to_ms(last.at) < repeat_window_ms) return false;
    await db().query("insert into page_views (at, user_id, path) values ($1, $2, $3)", [to_timestamp(at), user_id, path]);
    return true;
}

// The newest visits, oldest first.
export async function list_page_views(): Promise<page_view[]> {
    const rows = await db().query(
        "select id, at, user_id, path from (select * from page_views order by at desc, id desc limit $1) recent order by at, id",
        [max_views],
    );
    return rows.map((row) => ({ id: Number(row.id), at: to_ms(row.at), user_id: String(row.user_id), path: String(row.path) }));
}
