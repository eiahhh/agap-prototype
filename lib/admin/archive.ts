// The Super Admin's read-only archive (Figma "SA - HISTORICAL RECORDS"): announcements, weather reports
// and account changes as one kind of row, with search, a from-date filter, paging and CSV export.

import { list_all_activity, type system_activity_entry, type system_activity_kind } from "./system_activity";
import { list_users, type demo_user } from "@/lib/auth/demo_users";
import type { advisory } from "@/lib/cdrrmo/advisories";
import { csv_cell } from "@/lib/cdrrmo/records_csv";
import { manila_date, type daily_weather } from "@/lib/cdrrmo/weather_history";
import { get_weather_history } from "@/lib/weather/store";

export const archive_tabs = ["announcements", "weather", "accounts"] as const;
export type archive_tab = (typeof archive_tabs)[number];

export const archive_tab_labels: Record<archive_tab, string> = {
    announcements: "Announcements",
    weather: "Weather reports",
    accounts: "Account changes",
};

export const archive_search_placeholders: Record<archive_tab, string> = {
    announcements: "Search announcements...",
    weather: "Search weather reports...",
    accounts: "Search account changes...",
};

export type archive_tone = "success" | "pending" | "danger" | "neutral";

export type archive_row = {
    id: string; // shown under the title, e.g. AGP-2026-007
    title: string;
    recorded_by: string;
    at: number;
    status: string;
    tone: archive_tone;
};

export type archive_filter = {
    tab: archive_tab;
    q: string;
    from: string | null; // YYYY-MM-DD, Manila
    page: number;
};

export const archive_per_page = 10;
export const weather_archive_days = 90;

const date_pattern = /^\d{4}-\d{2}-\d{2}$/;

function first(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value) ?? "";
}

function is_archive_tab(value: string): value is archive_tab {
    return (archive_tabs as readonly string[]).includes(value);
}

export function parse_archive_filter(params: Record<string, string | string[] | undefined>): archive_filter {
    const tab = first(params.tab);
    const from = first(params.from);
    const page = Number.parseInt(first(params.page), 10);
    return {
        tab: is_archive_tab(tab) ? tab : "announcements",
        q: first(params.q).trim().slice(0, 100),
        from: date_pattern.test(from) ? from : null,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export function archive_search_params(filter: archive_filter): URLSearchParams {
    const params = new URLSearchParams();
    if (filter.tab !== "announcements") params.set("tab", filter.tab);
    if (filter.q) params.set("q", filter.q);
    if (filter.from) params.set("from", filter.from);
    if (filter.page > 1) params.set("page", String(filter.page));
    return params;
}

export function archive_href(filter: archive_filter, path = "/dashboard/records"): string {
    const search = archive_search_params(filter).toString();
    return search ? `${path}?${search}` : path;
}

function user_name(users: ReadonlyMap<string, demo_user>, user_id: string | undefined): string {
    return (user_id && users.get(user_id)?.name) || "CDRRMO";
}

function announcement_status(item: advisory): { status: string; tone: archive_tone } {
    if (item.status === "published") return { status: "Published", tone: "success" };
    if (item.status === "cancelled") return { status: "Cancelled", tone: "danger" };
    if (item.review?.state === "in_review") return { status: "Pending Review", tone: "pending" };
    if (item.review?.state === "approved") return { status: "Approved", tone: "success" };
    if (item.review?.state === "changes_requested") return { status: "Rejected", tone: "danger" };
    return item.status === "scheduled" ? { status: "Scheduled", tone: "pending" } : { status: "Draft", tone: "neutral" };
}

// Every notice, newest activity first. IDs count up in the order notices were created.
// `users` puts names to the officers who recorded each notice.
export function announcement_rows(items: readonly advisory[], users: ReadonlyMap<string, demo_user>): archive_row[] {
    const by_creation = [...items].sort((first_item, second_item) => first_item.created_at - second_item.created_at);
    return by_creation
        .map((item, index) => ({
            id: `AGP-${manila_date(item.created_at).slice(0, 4)}-${String(index + 1).padStart(3, "0")}`,
            title: item.title,
            recorded_by: user_name(users, item.updated_by ?? item.review?.submitted_by),
            at: item.published_at ?? item.cancelled_at ?? item.updated_at,
            ...announcement_status(item),
        }))
        .sort((first_row, second_row) => second_row.at - first_row.at);
}

function rain_condition(peak_mm_per_hr: number): string {
    if (peak_mm_per_hr === 0) return "No rain";
    if (peak_mm_per_hr < 2.5) return "Light rain";
    if (peak_mm_per_hr < 7.5) return "Moderate rain";
    if (peak_mm_per_hr < 15) return "Heavy rain";
    return "Intense rain";
}

// One report per day, newest first. "Moderate rain · Heat index 33°C · 21 mm".
export function weather_rows(days: readonly daily_weather[]): archive_row[] {
    return [...days]
        .sort((first_day, second_day) => second_day.day_start - first_day.day_start)
        .map((day) => ({
            id: `WX-${day.date.replaceAll("-", "")}`,
            title: `${rain_condition(day.peak_rainfall_mm_per_hr)} · Heat index ${day.max_heat_index_c}°C · ${day.total_rainfall_mm} mm`,
            recorded_by: "Open-Meteo",
            at: day.day_start,
            status: "Recorded",
            tone: "success",
        }));
}

const account_change_text: Partial<Record<system_activity_kind, (detail: string) => string>> = {
    user_created: (name) => `${name} invited`,
    user_updated: (name) => `${name} details updated`,
    user_approved: (name) => `${name} approved`,
    user_deactivated: (name) => `${name} deactivated`,
    user_reactivated: (name) => `${name} activated`,
    password_reset: (name) => `${name} password reset`,
    permissions_updated: (roles) => `Role permission updated · ${roles}`,
    account_approved: (name) => `${name} account request approved`,
    account_rejected: (name) => `${name} account request rejected`,
};

// Changes to accounts and roles, newest first. Sign-ins and requests from the public pages are left out.
export function account_change_rows(entries: readonly system_activity_entry[]): archive_row[] {
    return entries
        .filter((entry) => account_change_text[entry.kind])
        .map((entry) => ({
            id: `ACC-${String(entry.id).padStart(4, "0")}`,
            title: account_change_text[entry.kind]!(entry.detail ?? "Account"),
            recorded_by: entry.actor,
            at: entry.at,
            status: "Completed",
            tone: "success" as const,
        }))
        .sort((first_row, second_row) => second_row.at - first_row.at || second_row.id.localeCompare(first_row.id));
}

export async function rows_for_tab(tab: archive_tab, advisories: readonly advisory[], now = Date.now()): Promise<archive_row[]> {
    if (tab === "announcements") return announcement_rows(advisories, new Map((await list_users()).map((user) => [user.id, user])));
    if (tab === "weather") return weather_rows(await get_weather_history(weather_archive_days, now));
    return account_change_rows(await list_all_activity());
}

// Search looks at the title, ID, who recorded it and the status. The from-date is inclusive, in Manila time.
export function filter_archive(rows: archive_row[], filter: archive_filter): archive_row[] {
    const needle = filter.q.toLowerCase();
    return rows.filter((row) => {
        if (filter.from && manila_date(row.at) < filter.from) return false;
        if (!needle) return true;
        return [row.title, row.id, row.recorded_by, row.status].some((text) => text.toLowerCase().includes(needle));
    });
}

const csv_date_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });

// UTF-8 with a byte order mark and CRLF line endings, so Excel opens it cleanly.
export function archive_to_csv(rows: archive_row[]): string {
    const lines = [
        ["ID", "Record", "Recorded by", "Date", "Status"],
        ...rows.map((row) => [row.id, row.title, row.recorded_by, csv_date_format.format(row.at), row.status]),
    ];
    return `\uFEFF${lines.map((cells) => cells.map(csv_cell).join(",")).join("\r\n")}\r\n`;
}
