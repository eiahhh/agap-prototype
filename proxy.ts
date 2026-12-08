import { NextResponse, type NextRequest } from "next/server";
import { record_activity } from "@/lib/admin/system_activity";
import { ip_from_headers } from "@/lib/auth/client_ip";
import { allowed_roles_for } from "@/lib/auth/route_access";
import { touch_session } from "@/lib/auth/sessions";
import { session_cookie_name, verify_session } from "@/lib/auth/session_token";
import { find_session_user } from "@/lib/auth/session_user";
import { is_page_visit, record_page_view } from "@/lib/it/page_views";
import { request_start_header } from "@/lib/it/system_health";

const guest_only_paths = ["/login", "/register", "/forgot-password"];

// Optimistic route check: signed-out users can't reach protected pages, signed-in users only reach
// the routes their role allows, and they skip the guest pages. Pages still verify the session themselves.
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const session_cookie = request.cookies.get(session_cookie_name)?.value;
    const session = await verify_session(session_cookie);
    const user = find_session_user(session);
    // Keeps "last active" on the User Access page current.
    if (user && session?.session_id) touch_session(session.session_id);
    const allowed_roles = allowed_roles_for(pathname);

    let response: NextResponse;
    if (pathname === "/") {
        // The home page has no content of its own: send visitors to where they belong.
        response = NextResponse.redirect(new URL(user ? "/dashboard" : "/login", request.nextUrl));
    } else if (allowed_roles && !user) {
        response = NextResponse.redirect(new URL("/login", request.nextUrl));
    } else if (allowed_roles && user && !allowed_roles.includes(user.role)) {
        response = NextResponse.redirect(new URL("/unauthorized", request.nextUrl));
        // Real visits only: prefetches of links the role can't open aren't attempts.
        if (is_page_visit(request.method, request.headers)) {
            record_activity({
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
        if (user && allowed_roles && is_page_visit(request.method, request.headers)) record_page_view(user.id, pathname);
    }

    // Clear a cookie that no longer maps to a valid user, so /login and /dashboard can't bounce between each other.
    if (session_cookie && !user) response.cookies.delete(session_cookie_name);

    return response;
}

// Stamps when the request reached the server, so the page can time its response (see Response_timer).
function with_request_start(headers: Headers): Headers {
    const stamped = new Headers(headers);
    stamped.set(request_start_header, String(Date.now()));
    return stamped;
}

// Must stay a static list (Next.js reads it at build time). Keep it in sync with route_roles and guest_only_paths.
export const config = {
    matcher: ["/", "/dashboard", "/dashboard/:path*", "/login", "/register", "/forgot-password"],
};
