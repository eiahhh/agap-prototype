// The browser-safe half of the user logs: action names and filter URLs. The filter form is a client
// component, so this file must not import server data (accounts, activity, page visits).

import type { user_role } from "@/lib/auth/demo_users";

export const user_log_actions = ["sign_in", "sign_out", "sign_in_failed", "page_view", "action"] as const;
export type user_log_action = (typeof user_log_actions)[number];

export const user_log_action_labels: Record<user_log_action, string> = {
    sign_in: "Sign-in",
    sign_out: "Sign-out",
    sign_in_failed: "Failed sign-in",
    page_view: "Page visit",
    action: "Action",
};

export type user_log_filter = {
    user: string | null; // user_key
    role: user_role | null;
    action: user_log_action | null;
    from: string | null; // YYYY-MM-DD, Manila, inclusive
    to: string | null; // YYYY-MM-DD, Manila, inclusive
    page: number;
};

export function user_logs_query(filter: Omit<user_log_filter, "page"> & { page?: number }): string {
    const params = new URLSearchParams();
    if (filter.user) params.set("user", filter.user);
    if (filter.role) params.set("role", filter.role);
    if (filter.action) params.set("action", filter.action);
    if (filter.from) params.set("from", filter.from);
    if (filter.to) params.set("to", filter.to);
    if (filter.page && filter.page > 1) params.set("page", String(filter.page));
    return params.toString();
}

export function user_logs_href(filter: Omit<user_log_filter, "page"> & { page?: number }): string {
    const query = user_logs_query(filter);
    return query ? `/dashboard/logs?${query}` : "/dashboard/logs";
}

export function is_filtered(filter: user_log_filter): boolean {
    return Boolean(filter.user || filter.role || filter.action || filter.from || filter.to);
}
