// Search, filters and paging for the Super Admin's users table. The filter lives in the URL,
// so a filtered view can be bookmarked and the browser's back button works.

import { is_user_role, user_statuses, type demo_user, type user_role, type user_status } from "@/lib/auth/demo_users";

export const users_per_page = 10;

// "Inactive" is the design's word for a deactivated account.
export const user_status_labels: Record<user_status, string> = {
    active: "Active",
    pending: "Pending",
    deactivated: "Inactive",
};

export type user_counts = { total: number } & Record<user_status, number>;

export function count_users(users: readonly demo_user[]): user_counts {
    const counts: user_counts = { total: users.length, active: 0, pending: 0, deactivated: 0 };
    for (const user of users) counts[user.status] += 1;
    return counts;
}

const time_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
const day_format = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });
const manila_day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });

// "Today · 10:28 AM", "Yesterday · 4:55 PM", "Jul 22 · 1:10 PM", or "Never signed in".
export function format_last_active(at: number | undefined, now = Date.now()): string {
    if (at === undefined) return "Never signed in";
    const day = manila_day.format(at);
    const label =
        day === manila_day.format(now) ? "Today" : day === manila_day.format(now - 86_400_000) ? "Yesterday" : day_format.format(at);
    return `${label} · ${time_format.format(at)}`;
}

// "Maria Cruz" → "MC"; a single name gives one letter.
export function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
    return letters.map((part) => part[0]!.toUpperCase()).join("");
}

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
