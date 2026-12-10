// The Super Admin's audit trail (Figma "SA - SYSTEM ACTIVITY"): every logged action, grouped by day,
// with search and category, user and date filters.

import { system_activity_labels, type system_activity_entry, type system_activity_kind } from "./system_activity";
import { manila_date } from "@/lib/cdrrmo/weather_history";

export const activity_categories = ["accounts", "roles", "records", "sign_ins", "system"] as const;
export type activity_category = (typeof activity_categories)[number];

export const activity_category_labels: Record<activity_category, string> = {
    accounts: "Accounts",
    roles: "Roles",
    records: "Records",
    sign_ins: "Sign-ins",
    system: "System",
};

export const activity_category_of: Record<system_activity_kind, activity_category> = {
    signed_in: "sign_ins",
    signed_out: "sign_ins",
    sign_in_failed: "sign_ins",
    account_locked: "sign_ins",
    unauthorized_access: "sign_ins",
    session_revoked: "sign_ins",
    user_locked: "accounts",
    user_unlocked: "accounts",
    unlock_denied: "accounts",
    account_requested: "accounts",
    account_approved: "accounts",
    account_rejected: "accounts",
    password_reset_requested: "accounts",
    user_created: "accounts",
    user_updated: "accounts",
    user_deactivated: "accounts",
    user_reactivated: "accounts",
    user_approved: "accounts",
    password_reset: "accounts",
    permissions_updated: "roles",
    announcement_published: "records",
    announcement_cancelled: "records",
    announcement_approved: "records",
    announcement_changes_requested: "records",
    records_exported: "records",
    maintenance_started: "system",
    maintenance_ended: "system",
    maintenance_message_updated: "system",
    backup_created: "system",
    backup_restored: "system",
    pubmat_downloaded: "records",
};

// A one-line headline, e.g. "Mariel Santos activated" or "Maria Cruz signed in".
export function activity_title(entry: system_activity_entry): string {
    const detail = entry.detail ?? "";
    switch (entry.kind) {
        case "signed_in":
            return `${entry.actor} signed in`;
        case "signed_out":
            return `${entry.actor} signed out`;
        case "sign_in_failed":
            return "Failed sign-in attempt";
        case "account_locked":
            return `${entry.actor} locked after failed sign-ins`;
        case "unauthorized_access":
            return `${entry.actor} was refused ${detail}`;
        case "session_revoked":
            return `${detail.split(" · ")[0]} signed out by ${entry.actor}`;
        case "user_locked":
            return `${detail} locked`;
        case "user_unlocked":
            return `${detail} unlocked`;
        case "unlock_denied":
            return `Unlock request from ${detail} denied`;
        case "account_requested":
            return `${entry.actor} requested a ${detail} account`;
        case "account_approved":
            return `Account request from ${detail} approved`;
        case "account_rejected":
            return `Account request from ${detail} rejected`;
        case "password_reset_requested":
            return "Password reset requested";
        case "user_created":
            return `Invitation created for ${detail}`;
        case "user_updated":
            return `${detail} details updated`;
        case "user_deactivated":
            return `${detail} deactivated`;
        case "user_reactivated":
            return `${detail} activated`;
        case "user_approved":
            return `${detail} approved`;
        case "password_reset":
            return `${detail} password reset`;
        case "permissions_updated":
            return detail === "No changes" ? "Permissions saved with no changes" : `${detail} permissions updated`;
        case "announcement_published":
            return `“${detail}” published`;
        case "announcement_cancelled":
            return `“${detail}” cancelled`;
        case "announcement_approved":
            return `“${detail}” approved`;
        case "announcement_changes_requested":
            return `“${detail}” sent back for changes`;
        case "records_exported":
            return `${detail.split(" · ")[0]} exported`;
        case "maintenance_started":
            return "Maintenance mode turned on";
        case "maintenance_ended":
            return "Maintenance mode turned off";
        case "maintenance_message_updated":
            return "Maintenance message updated";
        case "backup_created":
            return "Backup completed";
        case "pubmat_downloaded":
            return `Pubmat for “${detail.split(" · ")[0]}” downloaded`;
        case "backup_restored":
            return `Backup ${detail.split(" · ")[1] ?? ""} restored`.replace(/\s+/g, " "); // "Backup from Dec 8, 2:00 AM restored"
    }
}

export type activity_filter = {
    q: string;
    category: activity_category | null;
    actor: string | null;
    date: string | null; // YYYY-MM-DD, Manila
    page: number;
};

export const activity_per_page = 20;

const date_pattern = /^\d{4}-\d{2}-\d{2}$/;

function first(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value) ?? "";
}

function is_category(value: string): value is activity_category {
    return (activity_categories as readonly string[]).includes(value);
}

export function parse_activity_filter(params: Record<string, string | string[] | undefined>): activity_filter {
    const category = first(params.category);
    const actor = first(params.actor).trim();
    const date = first(params.date);
    const page = Number.parseInt(first(params.page), 10);
    return {
        q: first(params.q).trim().slice(0, 100),
        category: is_category(category) ? category : null,
        actor: actor ? actor.slice(0, 254) : null,
        date: date_pattern.test(date) ? date : null,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export function activity_href(filter: activity_filter): string {
    const params = new URLSearchParams();
    if (filter.q) params.set("q", filter.q);
    if (filter.category) params.set("category", filter.category);
    if (filter.actor) params.set("actor", filter.actor);
    if (filter.date) params.set("date", filter.date);
    if (filter.page > 1) params.set("page", String(filter.page));
    const search = params.toString();
    return search ? `/dashboard/activity?${search}` : "/dashboard/activity";
}

// Newest first. Entries from the same millisecond keep the order they were recorded in, latest first.
export function newest_first(entries: readonly system_activity_entry[]): system_activity_entry[] {
    return [...entries].sort((first_entry, second_entry) => second_entry.at - first_entry.at || second_entry.id - first_entry.id);
}

export function filter_activity(entries: readonly system_activity_entry[], filter: activity_filter): system_activity_entry[] {
    const needle = filter.q.toLowerCase();
    return newest_first(entries).filter((entry) => {
        if (filter.category && activity_category_of[entry.kind] !== filter.category) return false;
        if (filter.actor && entry.actor !== filter.actor) return false;
        if (filter.date && manila_date(entry.at) !== filter.date) return false;
        if (!needle) return true;
        return [activity_title(entry), entry.actor, entry.detail ?? "", system_activity_labels[entry.kind]].some((text) =>
            text.toLowerCase().includes(needle),
        );
    });
}

// Everyone who appears in the log, for the user filter, sorted by name.
export function activity_actors(entries: readonly system_activity_entry[]): string[] {
    return [...new Set(entries.map((entry) => entry.actor))].sort((first_name, second_name) => first_name.localeCompare(second_name));
}

export type activity_day = { date: string; label: string; entries: system_activity_entry[] };

const day_label_format = new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });

// Groups newest-first entries under "Today", "Yesterday" or the date.
export function group_by_day(entries: system_activity_entry[], now = Date.now()): activity_day[] {
    const today = manila_date(now);
    const yesterday = manila_date(now - 86_400_000);
    const days: activity_day[] = [];
    for (const entry of entries) {
        const date = manila_date(entry.at);
        let day = days[days.length - 1];
        if (!day || day.date !== date) {
            const label = date === today ? "Today" : date === yesterday ? "Yesterday" : day_label_format.format(entry.at);
            day = { date, label, entries: [] };
            days.push(day);
        }
        day.entries.push(entry);
    }
    return days;
}

export type activity_stats = { today: number; account_changes: number; role_changes: number; failed_sign_ins: number };

// The four cards: events since midnight, account and role changes in the last 48 hours, failed sign-ins in the last 24.
export function activity_stats(entries: readonly system_activity_entry[], now = Date.now()): activity_stats {
    const today = manila_date(now);
    const since = (hours: number) => entries.filter((entry) => entry.at > now - hours * 3_600_000 && entry.at <= now);
    const is_account_change = (entry: system_activity_entry) =>
        activity_category_of[entry.kind] === "accounts" && entry.kind !== "account_requested" && entry.kind !== "password_reset_requested";
    return {
        today: entries.filter((entry) => manila_date(entry.at) === today && entry.at <= now).length,
        account_changes: since(48).filter(is_account_change).length,
        role_changes: since(48).filter((entry) => entry.kind === "permissions_updated").length,
        failed_sign_ins: since(24).filter((entry) => entry.kind === "sign_in_failed").length,
    };
}
