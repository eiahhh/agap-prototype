import { find_user_by_id, type demo_user } from "./demo_users";
import { find_open_session } from "./sessions";
import type { session_payload } from "./session_token";

// The user behind a verified session, or null when the account is gone, deactivated, or its role
// no longer matches the role the session was signed with, or the session was signed out from
// User Access. No Next.js imports, so proxy.ts can use it too.
export async function find_session_user(session: session_payload | null): Promise<demo_user | null> {
    if (!session) return null;
    if (session.session_id && !(await find_open_session(session.session_id))) return null;
    const user = await find_user_by_id(session.user_id);
    return user && user.status === "active" && user.role === session.role ? user : null;
}
