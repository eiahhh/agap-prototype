// Per-officer notification settings, stored in notification_preferences.
// Muted types still appear on the Notifications page, but they don't count towards the
// unread badge and are left out of the dashboard inbox.

import { db } from "@/lib/db/client";
import { list_notifications, notification_kinds, type notification_kind, type notification_view } from "./notifications";

export async function muted_kinds(user_id: string): Promise<notification_kind[]> {
    const [row] = await db().query<{ muted_kinds: string[] }>("select muted_kinds from notification_preferences where user_id = $1", [user_id]);
    return notification_kinds.filter((kind) => row?.muted_kinds.includes(kind));
}

export async function set_muted_kinds(user_id: string, kinds: readonly string[]) {
    const valid = notification_kinds.filter((kind) => kinds.includes(kind));
    await db().query(
        `insert into notification_preferences (user_id, muted_kinds) select id, $2::text[] from users where id = $1
         on conflict (user_id) do update set muted_kinds = excluded.muted_kinds`,
        [user_id, valid],
    );
}

export async function is_muted(user_id: string, kind: notification_kind): Promise<boolean> {
    return (await muted_kinds(user_id)).includes(kind);
}

// The dashboard inbox: newest first, without muted types.
export async function list_inbox_notifications(user_id: string, limit: number): Promise<notification_view[]> {
    const muted = await muted_kinds(user_id);
    return (await list_notifications(user_id)).filter((item) => !muted.includes(item.kind)).slice(0, limit);
}

// What the unread badges show: unread notifications that aren't muted.
export async function count_inbox_unread(user_id: string): Promise<number> {
    const muted = await muted_kinds(user_id);
    return (await list_notifications(user_id, { unread_only: true })).filter((item) => !muted.includes(item.kind)).length;
}
