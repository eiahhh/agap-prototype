// PROTOTYPE ONLY: signed-in sessions are kept in server memory and clear on restart.
// No Next.js imports, so proxy.ts can use it.
//
// One record per sign-in, so IT Staff can see who is signed in where (Figma "IT - UA (ACTIVE
// SESSIONS)") and sign a session out. The session cookie carries the record's id; once the record
// is gone, the proxy and the pages treat the cookie as signed out.

export type user_session = {
    id: string;
    user_id: string;
    device: string; // "Chrome · Windows"
    ip: string;
    created_at: number;
    last_active_at: number;
    expires_at: number;
};

// On globalThis so the proxy, pages and actions share one list (see shared_stores.test.ts).
const global_store = globalThis as typeof globalThis & { __agap_sessions?: Map<string, user_session> };

function sessions(): Map<string, user_session> {
    global_store.__agap_sessions ??= new Map();
    return global_store.__agap_sessions;
}

export function open_session(details: { user_id: string; user_agent: string; ip: string; expires_at: number }, now = Date.now()): string {
    const id = crypto.randomUUID();
    sessions().set(id, {
        id,
        user_id: details.user_id,
        device: device_from_user_agent(details.user_agent),
        ip: details.ip,
        created_at: now,
        last_active_at: now,
        expires_at: details.expires_at,
    });
    return id;
}

export function find_open_session(id: string, now = Date.now()): user_session | null {
    const session = sessions().get(id);
    return session && session.expires_at > now ? session : null;
}

// Called by the proxy on each signed-in request.
export function touch_session(id: string, now = Date.now()) {
    const session = find_open_session(id, now);
    if (session) session.last_active_at = Math.max(session.last_active_at, now);
}

// Returns the session that was closed, or null if there was none.
export function close_session(id: string): user_session | null {
    const session = sessions().get(id) ?? null;
    sessions().delete(id);
    return session;
}

// Signs a user out everywhere. Returns how many sessions were closed.
export function close_user_sessions(user_id: string, now = Date.now()): number {
    let closed = 0;
    for (const session of [...sessions().values()]) {
        if (session.user_id !== user_id) continue;
        sessions().delete(session.id);
        if (session.expires_at > now) closed += 1;
    }
    return closed;
}

// Open sessions, most recently active first.
export function list_open_sessions(now = Date.now()): user_session[] {
    return [...sessions().values()].filter((session) => session.expires_at > now).sort((a, b) => b.last_active_at - a.last_active_at);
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

// Test helper.
export function reset_sessions() {
    global_store.__agap_sessions = undefined;
}
