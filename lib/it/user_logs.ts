// User logs for IT Staff: sign-ins, sign-outs, failed sign-ins, pages opened and other actions,
// one row per event, with filters for user, role, action and date range.

import { list_all_activity, system_activity_labels, type system_activity_entry } from "@/lib/admin/system_activity";
import { is_user_role, list_users, role_labels, type demo_user, type user_role } from "@/lib/auth/demo_users";
import { csv_cell } from "@/lib/cdrrmo/records_csv";
import { manila_date } from "@/lib/cdrrmo/weather_history";
import { list_page_views, type page_view } from "./page_views";
import { user_log_action_labels, user_log_actions, type user_log_action, type user_log_filter } from "./user_log_filter";

export {
    is_filtered,
    user_log_action_labels,
    user_log_actions,
    user_logs_href,
    user_logs_query,
    type user_log_action,
    type user_log_filter,
} from "./user_log_filter";

export type user_log_entry = {
    key: string; // unique across both sources
    at: number;
    action: user_log_action;
    user_key: string; // account id, or the lowercased email or name for people without an account
    user: string; // display name, or the email that was typed
    email: string | null;
    role: user_role | null; // the account's current role
    detail: string;
    href: string | null; // the page opened, or the activity entry
};

// Readable names for the pages people open. The longest matching prefix wins.
const page_names: Record<string, string> = {
    "/dashboard": "Dashboard",
    "/dashboard/weather": "Weather monitoring",
    "/dashboard/announcements": "Announcements",
    "/dashboard/advisories": "Advisories",
    "/dashboard/reviews": "Reviews",
    "/dashboard/records": "Records",
    "/dashboard/notifications": "Notifications",
    "/dashboard/requests": "Account requests",
    "/dashboard/users": "User management",
    "/dashboard/roles": "Roles & permissions",
    "/dashboard/activity": "System activity",
    "/dashboard/monitoring": "System monitoring",
    "/dashboard/logs": "User logs",
    "/dashboard/security": "Security logs",
    "/dashboard/access": "User access",
    "/dashboard/maintenance": "Maintenance",
    "/dashboard/logs/export": "User logs CSV download",
    "/dashboard/records/export": "Records CSV download",
    "/dashboard/records/archive": "Records archive download",
};

export function page_name(path: string): string {
    const prefix = Object.keys(page_names)
        .filter((candidate) => path === candidate || path.startsWith(`${candidate}/`))
        .sort((a, b) => b.length - a.length)[0];
    return prefix ? page_names[prefix] : path;
}

type accounts = { by_id: ReadonlyMap<string, demo_user>; by_email: ReadonlyMap<string, demo_user> };

function from_page_view(view: page_view, { by_id }: accounts): user_log_entry {
    const account = by_id.get(view.user_id);
    return {
        key: `view-${view.id}`,
        at: view.at,
        action: "page_view",
        user_key: view.user_id,
        user: account?.name ?? view.user_id,
        email: account?.email ?? null,
        role: account?.role ?? null,
        detail: `Opened ${page_name(view.path)} · ${view.path}`,
        href: view.path,
    };
}

function from_activity(entry: system_activity_entry, { by_id, by_email }: accounts): user_log_entry {
    const account = entry.actor_id ? by_id.get(entry.actor_id) : by_email.get(entry.actor.trim().toLowerCase());
    const action: user_log_action =
        entry.kind === "signed_in" ? "sign_in" : entry.kind === "signed_out" ? "sign_out" : entry.kind === "sign_in_failed" ? "sign_in_failed" : "action";
    const detail =
        action === "sign_in_failed"
            ? account
                ? "Wrong password"
                : "No account with this email"
            : action === "action"
              ? [system_activity_labels[entry.kind], entry.detail].filter(Boolean).join(" · ")
              : system_activity_labels[entry.kind];

    return {
        key: `activity-${entry.id}`,
        at: entry.at,
        action,
        user_key: account?.id ?? entry.actor.toLowerCase(),
        user: action === "sign_in_failed" ? entry.actor : (account?.name ?? entry.actor),
        email: account?.email ?? (entry.actor.includes("@") ? entry.actor.toLowerCase() : null),
        role: account?.role ?? null,
        detail,
        href: `/dashboard/activity/${entry.id}`,
    };
}

// Every event, newest first.
export async function list_user_logs(): Promise<user_log_entry[]> {
    const [activity, views, users] = await Promise.all([list_all_activity(), list_page_views(), list_users()]);
    const known: accounts = { by_id: new Map(users.map((user) => [user.id, user])), by_email: new Map(users.map((user) => [user.email, user])) };
    return [...activity.map((entry) => from_activity(entry, known)), ...views.map((view) => from_page_view(view, known))].sort((a, b) => b.at - a.at);
}

export const user_logs_per_page = 25;

const date_pattern = /^\d{4}-\d{2}-\d{2}$/;

function first(value: string | string[] | undefined): string {
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

function is_action(value: string): value is user_log_action {
    return (user_log_actions as readonly string[]).includes(value);
}

export function parse_user_log_filter(params: Record<string, string | string[] | undefined>): user_log_filter {
    const user = first(params.user).slice(0, 254);
    const role = first(params.role);
    const action = first(params.action);
    let from: string | null = date_pattern.test(first(params.from)) ? first(params.from) : null;
    let to: string | null = date_pattern.test(first(params.to)) ? first(params.to) : null;
    if (from && to && from > to) [from, to] = [to, from];
    const page = Number.parseInt(first(params.page), 10);

    return {
        user: user || null,
        role: is_user_role(role) ? role : null,
        action: is_action(action) ? action : null,
        from,
        to,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export function filter_user_logs(entries: user_log_entry[], filter: user_log_filter): user_log_entry[] {
    return entries.filter((entry) => {
        if (filter.user && entry.user_key !== filter.user) return false;
        if (filter.role && entry.role !== filter.role) return false;
        if (filter.action && entry.action !== filter.action) return false;
        const date = manila_date(entry.at);
        if (filter.from && date < filter.from) return false;
        if (filter.to && date > filter.to) return false;
        return true;
    });
}

// Everyone in the log, for the user filter, sorted by name.
export function user_log_people(entries: user_log_entry[]): { key: string; label: string }[] {
    const people = new Map<string, string>();
    for (const entry of entries) {
        if (!people.has(entry.user_key)) people.set(entry.user_key, entry.email && entry.email !== entry.user ? `${entry.user} (${entry.email})` : entry.user);
    }
    return [...people].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
}

export type user_log_stats = { sign_ins: number; failed_sign_ins: number; page_views: number; active_users: number };

// The four cards, all for the last 24 hours.
export function user_log_stats(entries: user_log_entry[], now = Date.now()): user_log_stats {
    const recent = entries.filter((entry) => entry.at > now - 24 * 3_600_000 && entry.at <= now);
    return {
        sign_ins: recent.filter((entry) => entry.action === "sign_in").length,
        failed_sign_ins: recent.filter((entry) => entry.action === "sign_in_failed").length,
        page_views: recent.filter((entry) => entry.action === "page_view").length,
        active_users: new Set(recent.filter((entry) => entry.role !== null && entry.action !== "sign_in_failed").map((entry) => entry.user_key)).size,
    };
}

export type user_logs_view = {
    now: number;
    stats: user_log_stats;
    people: { key: string; label: string }[];
    matching: user_log_entry[];
};

// Everything the page shows, read at one moment.
export async function get_user_logs_view(filter: user_log_filter, now = Date.now()): Promise<user_logs_view> {
    const entries = await list_user_logs();
    return { now, stats: user_log_stats(entries, now), people: user_log_people(entries), matching: filter_user_logs(entries, filter) };
}

const manila_offset_ms = 8 * 3_600_000;

// "2026-12-04 10:00:05" in Manila time.
function manila_timestamp(at: number): string {
    return new Date(at + manila_offset_ms).toISOString().slice(0, 19).replace("T", " ");
}

// Every matching entry (all pages), for the CSV download.
export function user_logs_to_csv(entries: user_log_entry[]): string {
    const header = ["Time (Manila)", "Event", "User", "Email", "Role", "Details", "Link"];
    const rows = entries.map((entry) => [
        manila_timestamp(entry.at),
        user_log_action_labels[entry.action],
        entry.user,
        entry.email ?? "",
        entry.role ? role_labels[entry.role] : "No account",
        entry.detail,
        entry.href ?? "",
    ]);
    // CRLF line endings and a byte order mark so Excel opens it as UTF-8.
    return "\uFEFF" + [header, ...rows].map((row) => row.map(csv_cell).join(",")).join("\r\n") + "\r\n";
}
