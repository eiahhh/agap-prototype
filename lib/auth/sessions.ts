// Signed-in sessions, stored in the sessions table. No Next.js imports, so proxy.ts can use it.
//
// One record per sign-in, so IT Staff can see who is signed in where (Figma "IT - UA (ACTIVE
// SESSIONS)") and sign a session out. The session cookie carries the record's id; once the record
// is closed, the proxy and the pages treat the cookie as signed out.

import { db, to_ms, to_timestamp, type db_row } from "@/lib/db/client";

export type user_session = {
    id: string;
    user_id: string;
    device: string; // "Chrome · Windows"
    ip: string;
    created_at: number;
    last_active_at: number;
    expires_at: number;
};

const columns = "id, user_id, device, ip, created_at, last_active_at, expires_at";

function from_row(row: db_row): user_session {
    return {
        id: String(row.id),
        user_id: String(row.user_id),
        device: String(row.device),
        ip: String(row.ip),
        created_at: to_ms(row.created_at),
        last_active_at: to_ms(row.last_active_at),
        expires_at: to_ms(row.expires_at),
    };
}

export async function open_session(
    details: { user_id: string; user_agent: string; ip: string; expires_at: number },
    now = Date.now(),
): Promise<string> {
    const id = crypto.randomUUID();
    await db().query(
        "insert into sessions (id, user_id, device, ip, created_at, last_active_at, expires_at) values ($1, $2, $3, $4, $5, $5, $6)",
        [id, details.user_id, device_from_user_agent(details.user_agent), details.ip, to_timestamp(now), to_timestamp(details.expires_at)],
    );
    return id;
}

export async function find_open_session(id: string, now = Date.now()): Promise<user_session | null> {
    const [row] = await db().query(`select ${columns} from sessions where id = $1 and closed_at is null and expires_at > $2`, [id, to_timestamp(now)]);
    return row ? from_row(row) : null;
}

// Called by the proxy on each signed-in request.
export async function touch_session(id: string, now = Date.now()) {
    await db().query(
        "update sessions set last_active_at = greatest(last_active_at, $2) where id = $1 and closed_at is null and expires_at > $2",
        [id, to_timestamp(now)],
    );
}

// Returns the session that was closed, or null if there was none.
export async function close_session(id: string, now = Date.now()): Promise<user_session | null> {
    const [row] = await db().query(`update sessions set closed_at = $2 where id = $1 and closed_at is null returning ${columns}`, [id, to_timestamp(now)]);
    return row ? from_row(row) : null;
}

// Signs a user out everywhere. Returns how many open sessions were closed.
export async function close_user_sessions(user_id: string, now = Date.now()): Promise<number> {
    const rows = await db().query<{ expires_at: unknown }>(
        "update sessions set closed_at = $2 where user_id = $1 and closed_at is null returning expires_at",
        [user_id, to_timestamp(now)],
    );
    return rows.filter((row) => to_ms(row.expires_at) > now).length;
}

// Open sessions, most recently active first.
export async function list_open_sessions(now = Date.now()): Promise<user_session[]> {
    const rows = await db().query(
        `select ${columns} from sessions where closed_at is null and expires_at > $1 order by last_active_at desc, created_at desc`,
        [to_timestamp(now)],
    );
    return rows.map(from_row);
}

// How many different people are signed in right now.
export async function count_signed_in_users(now = Date.now()): Promise<number> {
    const [row] = await db().query<{ count: number }>(
        "select count(distinct user_id)::int as count from sessions where closed_at is null and expires_at > $1",
        [to_timestamp(now)],
    );
    return row.count;
}
// "Chrome · Windows", "Safari · iPhone". Order matters: Edge and Opera also say Chrome, and Chrome also says Safari.
export function device_from_user_agent(user_agent: string): string {
    const ua = user_agent ?? "";
    const browser = /Edg\//.test(ua)
        ? "Edge"
        : /OPR\/|Opera/.test(ua)
          ? "Opera"
          : /Firefox\/|FxiOS/.test(ua)
            ? "Firefox"
            : /Chrome\/|CriOS/.test(ua)
              ? "Chrome"
              : /Safari\//.test(ua)
                ? "Safari"
                : null;
    const system = /iPhone/.test(ua)
        ? "iPhone"
        : /iPad/.test(ua)
          ? "iPad"
          : /Android/.test(ua)
            ? "Android"
            : /Windows/.test(ua)
              ? "Windows"
              : /Mac OS X|Macintosh/.test(ua)
                ? "macOS"
                : /CrOS/.test(ua)
                  ? "ChromeOS"
                  : /Linux/.test(ua)
                    ? "Linux"
                    : null;
    if (!browser && !system) return "Unknown device";
    return [browser ?? "Unknown browser", system ?? "Unknown system"].join(" · ");
}
