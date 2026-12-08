// Where a request came from, for the security logs. Behind a proxy or load balancer the first
// x-forwarded-for entry is the visitor; local development has no such header.
import { headers } from "next/headers";

export const unknown_ip = "unknown";

export function ip_from_headers(request_headers: Headers): string {
    const forwarded = request_headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    return forwarded || request_headers.get("x-real-ip")?.trim() || unknown_ip;
}

// The browser's user agent, for the device shown on active sessions.
export async function request_user_agent(): Promise<string> {
    try {
        return (await headers()).get("user-agent") ?? "";
    } catch {
        return "";
    }
}

// For Server Actions, which have no request object.
export async function request_ip(): Promise<string> {
    try {
        return ip_from_headers(await headers());
    } catch {
        return unknown_ip;
    }
}
