// Search, filters and paging for the Super Admin's users table. The filter lives in the URL,
// so a filtered view can be bookmarked and the browser's back button works.

import { is_user_role, user_statuses, type demo_user, type user_role, type user_status } from "@/lib/auth/demo_users";

export const users_per_page = 10;

export const user_status_labels: Record<user_status, string> = {
    active: "Active",
    deactivated: "Deactivated",
};

export type user_filter = {
    q: string;
    role: user_role | null;
    status: user_status | null;
    page: number;
};

function first(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value) ?? "";
}

function is_user_status(value: string): value is user_status {
    return (user_statuses as readonly string[]).includes(value);
}

export function parse_user_filter(params: Record<string, string | string[] | undefined>): user_filter {
    const role = first(params.role);
    const status = first(params.status);
    const page = Number.parseInt(first(params.page), 10);
    return {
        q: first(params.q).trim().slice(0, 100),
        role: is_user_role(role) ? role : null,
        status: is_user_status(status) ? status : null,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export function users_href(filter: user_filter): string {
    const params = new URLSearchParams();
    if (filter.q) params.set("q", filter.q);
    if (filter.role) params.set("role", filter.role);
    if (filter.status) params.set("status", filter.status);
    if (filter.page > 1) params.set("page", String(filter.page));
    const search = params.toString();
    return search ? `/dashboard/users?${search}` : "/dashboard/users";
}

// Matching users, sorted by name. Search looks at name, email and employee ID.
export function filter_users(users: readonly demo_user[], filter: user_filter): demo_user[] {
    const needle = filter.q.toLowerCase();
    return users
        .filter((user) => !filter.role || user.role === filter.role)
        .filter((user) => !filter.status || user.status === filter.status)
        .filter((user) => !needle || [user.name, user.email, user.employee_id].some((text) => text.toLowerCase().includes(needle)))
        .sort((first_user, second_user) => first_user.name.localeCompare(second_user.name));
}
