// The CDRRMO inbox, stored in the notifications table. Every CDRRMO officer sees the same
// notifications; read and cleared state is tracked per officer in notification_reads.

import { db, to_ms, to_timestamp, type db_row } from "@/lib/db/client";

export const notification_kinds = ["weather", "advisory", "delivery", "system"] as const;
export type notification_kind = (typeof notification_kinds)[number];

export const notification_kind_labels: Record<notification_kind, string> = {
    weather: "Weather alert",
    advisory: "Advisory",
    delivery: "Delivery",
    system: "System",
};

export type inbox_notification = {
    id: string;
    kind: notification_kind;
    title: string;
    body: string;
    created_at: number;
    href?: string; // the page the notification is about
    actor_id?: string; // the officer whose action caused it; it starts as read for them
    read_by: Record<string, number>; // user id → when they read it
    dismissed_by?: Record<string, number>; // user id → when they cleared it from their inbox
};

// A notification as one officer sees it.
export type notification_view = Omit<inbox_notification, "read_by" | "dismissed_by"> & { is_read: boolean; is_dismissed: boolean };

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

// Both demo officers start with the same notifications read.
function read_by_all(at: number): Record<string, number> {
    return { u_cdrrmo: at, u_cdrrmo_head: at };
}

export async function seed_notifications(now: number = Date.now()) {
    const samples: Array<Omit<inbox_notification, "id">> = [
        {
            kind: "weather",
            title: "PAGASA raised a Yellow Rainfall Warning",
            body: "Moderate to heavy rain over Cavite in the next 3 hours. Flooding is possible in low-lying areas.",
            created_at: now - 12 * minute,
            href: "/dashboard/weather",
            read_by: {},
        },
        {
            kind: "advisory",
            title: "Advisory scheduled for publishing",
            body: "“Suspension of classes due to heavy rainfall” goes out in 45 minutes unless edited or cancelled.",
            created_at: now - 50 * minute,
            href: "/dashboard/announcements?tab=scheduled",
            read_by: {},
        },
        {
            kind: "delivery",
            title: "Facebook post failed",
            body: "The Sampaloc IV advisory could not be posted to the CDRRMO Facebook page. Post it manually.",
            created_at: now - 2 * hour + 2 * minute,
            href: "/dashboard/announcements?tab=published&q=Sampaloc",
            read_by: {},
        },
        {
            kind: "system",
            title: "SMS gateway maintenance tonight",
            body: "SMS blasts may be delayed from 11:00 PM to 1:00 AM.",
            created_at: now - 6 * hour,
            read_by: read_by_all(now - 5 * hour),
        },
        {
            kind: "weather",
            title: "Wind Signal No. 1 lifted over Cavite",
            body: "PAGASA has lifted Tropical Cyclone Wind Signal No. 1. Classes may resume.",
            created_at: now - 27 * hour,
            href: "/dashboard/weather",
            read_by: read_by_all(now - 26 * hour),
        },
        {
            kind: "delivery",
            title: "SMS blast completed",
            body: "48,500 recipients received yesterday's suspension notice.",
            created_at: now - 30 * hour,
            read_by: read_by_all(now - 29 * hour),
        },
        {
            kind: "weather",
            title: "PAGASA raised a Red Rainfall Warning",
            body: "Torrential rain over Cavite. Serious flooding expected in low-lying areas.",
            created_at: now - 2 * day - 3 * hour,
            href: "/dashboard/weather?range=7#history",
            read_by: read_by_all(now - 2 * day - 2 * hour),
        },
        {
            kind: "system",
            title: "New CDRRMO account approved",
            body: "CDRRMO Head can now sign in and review notices.",
            created_at: now - 4 * day,
            read_by: read_by_all(now - 4 * day + hour),
        },
    ];
    for (const sample of samples) await insert_notification({ ...sample, id: crypto.randomUUID() });
}

async function insert_notification(item: inbox_notification) {
    await db().query("insert into notifications (id, kind, title, body, created_at, href, actor_id) values ($1, $2, $3, $4, $5, $6, $7)", [
        item.id,
        item.kind,
        item.title,
        item.body,
        to_timestamp(item.created_at),
        item.href ?? null,
        item.actor_id ?? null,
    ]);
    for (const [user_id, at] of Object.entries(item.read_by)) {
        await db().query(
            `insert into notification_reads (notification_id, user_id, read_at) select $1, id, $3 from users where id = $2
             on conflict (notification_id, user_id) do update set read_at = excluded.read_at`,
            [item.id, user_id, to_timestamp(at)],
        );
    }
}

// Puts the sample notifications back. Used by tests.
export async function reset_notifications(now: number = Date.now()) {
    await db().query("delete from notifications");
    await seed_notifications(now);
}

export type notification_filter = {
    kind?: notification_kind;
    unread_only?: boolean;
    dismissed?: boolean; // true lists only cleared notifications; otherwise they're left out
    limit?: number;
};

function view(row: db_row): notification_view {
    const item: notification_view = {
        id: String(row.id),
        kind: row.kind as notification_kind,
        title: String(row.title),
        body: String(row.body),
        created_at: to_ms(row.created_at),
        is_read: row.read_at !== null,
        is_dismissed: row.dismissed_at !== null,
    };
    if (row.href !== null) item.href = String(row.href);
    if (row.actor_id !== null) item.actor_id = String(row.actor_id);
    return item;
}

// Newest first, as the given officer sees them.
export async function list_notifications(user_id: string, filter: notification_filter = {}): Promise<notification_view[]> {
    const rows = await db().query(
        `select n.id, n.kind, n.title, n.body, n.created_at, n.href, n.actor_id, r.read_at, r.dismissed_at
         from notifications n
         left join notification_reads r on r.notification_id = n.id and r.user_id = $1
         where (r.dismissed_at is not null) = $2
           and ($3::text is null or n.kind = $3)
           and (not $4 or r.read_at is null)
         order by n.created_at desc, n.id
         limit $5`,
        [user_id, filter.dismissed ?? false, filter.kind ?? null, filter.unread_only ?? false, filter.limit ?? null],
    );
    return rows.map(view);
}

export async function count_unread_notifications(user_id: string): Promise<number> {
    const [row] = await db().query<{ count: number }>(
        `select count(*)::int as count from notifications n
         left join notification_reads r on r.notification_id = n.id and r.user_id = $1
         where r.read_at is null and r.dismissed_at is null`,
        [user_id],
    );
    return row.count;
}

export async function add_notification(
    input: Pick<inbox_notification, "kind" | "title" | "body"> & { href?: string; actor_id?: string },
    now: number = Date.now(),
): Promise<inbox_notification> {
    const item: inbox_notification = {
        ...input,
        id: crypto.randomUUID(),
        created_at: now,
        read_by: input.actor_id ? { [input.actor_id]: now } : {},
    };
    await insert_notification(item);
    return item;
}

// Read state rows only exist for real accounts, so unknown users and notifications change nothing.
async function set_read_state(id: string, user_id: string, set: string, where: string, now: number | null): Promise<boolean> {
    await db().query(
        `insert into notification_reads (notification_id, user_id)
         select n.id, u.id from notifications n, users u where n.id = $1 and u.id = $2
         on conflict do nothing`,
        [id, user_id],
    );
    const updated = await db().query(
        `update notification_reads set ${set} where notification_id = $1 and user_id = $2 and ${where} returning 1`,
        [id, user_id, now === null ? null : to_timestamp(now)],
    );
    return updated.length > 0;
}

// Returns false when the id is unknown or the officer already read it.
export function mark_notification_read(id: string, user_id: string, now: number = Date.now()): Promise<boolean> {
    return set_read_state(id, user_id, "read_at = $3", "read_at is null", now);
}

// Returns false when the id is unknown or the officer hasn't read it.
export function mark_notification_unread(id: string, user_id: string): Promise<boolean> {
    return set_read_state(id, user_id, "read_at = $3", "read_at is not null", null);
}

// Returns how many notifications were newly marked as read for this officer.
export async function mark_all_notifications_read(user_id: string, now: number = Date.now()): Promise<number> {
    const rows = await db().query(
        `insert into notification_reads (notification_id, user_id, read_at)
         select n.id, u.id, $2 from notifications n, users u where u.id = $1
         on conflict (notification_id, user_id) do update set read_at = excluded.read_at
         where notification_reads.read_at is null
         returning 1`,
        [user_id, to_timestamp(now)],
    );
    return rows.length;
}

// Clears a notification from this officer's inbox. Clearing also marks it as read.
export function dismiss_notification(id: string, user_id: string, now: number = Date.now()): Promise<boolean> {
    return set_read_state(id, user_id, "dismissed_at = $3, read_at = coalesce(read_at, $3)", "dismissed_at is null", now);
}

// Puts a cleared notification back in this officer's inbox.
export function restore_notification(id: string, user_id: string): Promise<boolean> {
    return set_read_state(id, user_id, "dismissed_at = $3", "dismissed_at is not null", null);
}

// Clears every notification this officer has already read. Returns how many were cleared.
export async function clear_read_notifications(user_id: string, now: number = Date.now()): Promise<number> {
    const rows = await db().query(
        "update notification_reads set dismissed_at = $2 where user_id = $1 and read_at is not null and dismissed_at is null returning 1",
        [user_id, to_timestamp(now)],
    );
    return rows.length;
}
