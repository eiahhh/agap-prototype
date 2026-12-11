import { after, NextResponse, type NextRequest } from "next/server";
import { record_activity } from "@/lib/admin/system_activity";
import { ip_from_headers } from "@/lib/auth/client_ip";
import type { user_role } from "@/lib/auth/demo_users";
import { allowed_roles_for } from "@/lib/auth/route_access";
import { touch_session } from "@/lib/auth/sessions";
import { session_cookie_name, verify_session } from "@/lib/auth/session_token";
import { find_session_user } from "@/lib/auth/session_user";
import { can_bypass_maintenance, is_maintenance_on } from "@/lib/it/maintenance";
import { is_page_visit, record_page_view } from "@/lib/it/page_views";
import { request_start_header } from "@/lib/it/system_health";

const guest_only_paths = ["/login", "/register", "/forgot-password"];
const maintenance_path = "/maintenance";

// Optimistic route check: signed-out users can't reach protected pages, signed-in users only reach
// the routes their role allows, and they skip the guest pages. Pages still verify the session themselves.
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const session_cookie = request.cookies.get(session_cookie_name)?.value;
    // Independent lookups run together: each one is a round trip to the database.
    const [user, allowed_roles, session] = await verify_session(session_cookie).then(async (session) => {
        const [user, allowed_roles] = await Promise.all([find_session_user(session), allowed_roles_for(pathname)]);
        return [user, allowed_roles, session] as const;
    });
    // Keeps "last active" on the User Access page current. Runs after the response, so pages don't wait on it.
    const session_id = session?.session_id;
    if (user && session_id) await in_background(() => touch_session(session_id));

    let response: NextResponse;
    const maintenance_redirect = await maintenance_target(pathname, user?.role ?? null, Boolean(allowed_roles));
    if (maintenance_redirect) {
        response = NextResponse.redirect(new URL(maintenance_redirect, request.nextUrl));
    } else if (pathname === "/") {
        // The home page has no content of its own: send visitors to where they belong.
        response = NextResponse.redirect(new URL(user ? "/dashboard" : "/login", request.nextUrl));
    } else if (allowed_roles && !user) {
        response = NextResponse.redirect(new URL("/login", request.nextUrl));
    } else if (allowed_roles && user && !allowed_roles.includes(user.role)) {
        response = NextResponse.redirect(new URL("/unauthorized", request.nextUrl));
        // Real visits only: prefetches of links the role can't open aren't attempts.
        if (is_page_visit(request.method, request.headers)) {
            await record_activity({
                kind: "unauthorized_access",
                actor: user.name,
                actor_id: user.id,
                ip: ip_from_headers(request.headers),
                detail: pathname,
            });
        }
    } else if (user && guest_only_paths.includes(pathname)) {
        response = NextResponse.redirect(new URL("/dashboard", request.nextUrl));
    } else {
        response = NextResponse.next({ request: { headers: with_request_start(request.headers) } });
        // Signed-in visits to protected pages feed the IT Staff user logs.
        if (user && allowed_roles && is_page_visit(request.method, request.headers)) await in_background(() => record_page_view(user.id, pathname));
    }

    // Clear a cookie that no longer maps to a valid user, so /login and /dashboard can't bounce between each other.
    if (session_cookie && !user) response.cookies.delete(session_cookie_name);

    return response;
}

// Where maintenance mode sends this request, or null to carry on. While it is on, everyone without
// the maintenance permission sees /maintenance; signed-out visitors can still reach /login, so IT
// Staff can sign in (the login action turns everyone else away). Once it is off, /maintenance
// sends people back to where they belong.
async function maintenance_target(pathname: string, role: user_role | null, is_protected: boolean): Promise<string | null> {
    if (!(await is_maintenance_on())) return pathname === maintenance_path ? (role ? "/dashboard" : "/login") : null;
    if (pathname === maintenance_path) return null;
    if (role && (await can_bypass_maintenance(role))) return null;
    if (!role && (pathname === "/login" || is_protected)) return null; // sign-in stays open; protected pages redirect there as usual
    return maintenance_path;
}

// Stamps when the request reached the server, so the page can time its response (see Response_timer).
function with_request_start(headers: Headers): Headers {
    const stamped = new Headers(headers);
    stamped.set(request_start_header, String(Date.now()));
    return stamped;
}

// Must stay a static list (Next.js reads it at build time). Keep it in sync with route_roles and guest_only_paths.
export const config = {
    matcher: ["/", "/dashboard", "/dashboard/:path*", "/login", "/register", "/forgot-password", "/maintenance"],
};

// Writes the page doesn't need run after the response is sent. Outside a request (tests) after()
// throws, so they run straight away instead.
async function in_background(task: () => Promise<unknown>): Promise<void> {
    try {
        after(() => task().then(() => undefined));
    } catch {
        await task();
    }
}
