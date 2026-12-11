// Security logs for IT Staff (Figma "IT - SECURITY LOGS"): sign-ins, failed sign-ins, lockouts,
// refused page visits, password resets and permission changes, with severity, search and date
// filters. Runs of failed sign-ins from one account or one IP address are flagged.

import { list_all_activity, type system_activity_entry, type system_activity_kind } from "@/lib/admin/system_activity";
import { unknown_ip } from "@/lib/auth/client_ip";
import { list_users, type demo_user } from "@/lib/auth/demo_users";
import { count_locked_accounts } from "@/lib/auth/lockout";
import { burst_attempts as lockout_attempts, burst_window_ms as lockout_window_ms } from "@/lib/it/security";
import { manila_date } from "@/lib/cdrrmo/weather_history";
import { security_severities, type security_log_filter, type security_severity } from "./security_log_filter";

export * from "./security_log_filter";

export type security_log_entry = {
    id: number; // the system activity entry
    at: number;
    kind: system_activity_kind;
    event: string; // "Failed sign-in"
    severity: security_severity;
    account: string; // the email, or the name when there is no email
    ip: string; // partially masked, e.g. "112.205.xx.xx"
    result: string; // "Blocked", "Allowed", "Account locked", "Recorded"
    repeated_by: { account: boolean; ip: boolean }; // part of a run of failed sign-ins
};

const events: Partial<Record<system_activity_kind, { event: string; severity: security_severity; result: string }>> = {
    sign_in_failed: { event: "Failed sign-in", severity: "warning", result: "Blocked" },
    account_locked: { event: "Failed sign-in", severity: "critical", result: "Account locked" },
    unauthorized_access: { event: "Unauthorized access", severity: "warning", result: "Blocked" },
    signed_in: { event: "Successful sign-in", severity: "success", result: "Allowed" },
    permissions_updated: { event: "Permission change", severity: "info", result: "Recorded" },
    password_reset: { event: "Password changed", severity: "info", result: "Allowed" },
    password_reset_requested: { event: "Password reset request", severity: "info", result: "Recorded" },
    session_revoked: { event: "Session signed out", severity: "warning", result: "Recorded" },
    user_locked: { event: "Account locked by staff", severity: "critical", result: "Account locked" },
    user_unlocked: { event: "Account unlocked", severity: "info", result: "Allowed" },
    unlock_denied: { event: "Unlock request denied", severity: "warning", result: "Account locked" },
};

const failed_kinds: system_activity_kind[] = ["sign_in_failed", "account_locked"];

// Keeps the network and hides the host: 112.205.14.9 → 112.205.xx.xx, 2001:db8:1::5 → 2001:db8:xxxx.
export function mask_ip(raw: string): string {
    const ip = raw.replace(/^::ffff:/i, ""); // IPv4 written as IPv6
    if (!ip || ip === unknown_ip) return "Unknown";
    if (ip === "::1" || ip.startsWith("127.")) return "This computer"; // local development
    const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
    if (v4) return `${v4[1]}.${v4[2]}.xx.xx`;
    if (ip.includes(":")) return `${ip.split(":").filter(Boolean).slice(0, 2).join(":") || ""}:xxxx`;
    return "Unknown";
}

function account_of(entry: system_activity_entry, by_id: ReadonlyMap<string, demo_user>, by_email: ReadonlyMap<string, demo_user>): string {
    const account = entry.actor_id ? by_id.get(entry.actor_id) : by_email.get(entry.actor.trim().toLowerCase());
    return account?.email ?? entry.actor.toLowerCase();
}

// Flags every failed sign-in in a run of lockout_attempts or more inside lockout_window_ms,
// grouped once by account and once by IP address. Unknown addresses are never grouped.
function flag_repeats(entries: (security_log_entry & { raw_ip: string })[]) {
    const failures = entries.filter((entry) => failed_kinds.includes(entry.kind));
    const mark = (key_of: (entry: (typeof failures)[number]) => string | null, field: "account" | "ip") => {
        for (const [key, group] of Map.groupBy(failures, (entry) => key_of(entry) ?? "")) {
            if (!key) continue;
            const sorted = [...group].sort((a, b) => a.at - b.at || a.id - b.id);
            let start = 0;
            for (let end = 0; end < sorted.length; end += 1) {
                while (sorted[end].at - sorted[start].at > lockout_window_ms) start += 1;
                if (end - start + 1 >= lockout_attempts) for (let index = start; index <= end; index += 1) sorted[index].repeated_by[field] = true;
            }
        }
    };
    mark((entry) => entry.account, "account");
    mark((entry) => (entry.raw_ip === unknown_ip ? null : entry.raw_ip), "ip");
}

// Every security event, newest first.
export async function list_security_logs(): Promise<security_log_entry[]> {
    const [activity, users] = await Promise.all([list_all_activity(), list_users()]);
    const by_id = new Map(users.map((user) => [user.id, user]));
    const by_email = new Map(users.map((user) => [user.email, user]));
    const entries = activity.flatMap((entry) => {
        const shape = events[entry.kind];
        if (!shape) return [];
        const raw_ip = entry.ip ?? unknown_ip;
        return [{ id: entry.id, at: entry.at, kind: entry.kind, ...shape, account: account_of(entry, by_id, by_email), ip: mask_ip(raw_ip), raw_ip, repeated_by: { account: false, ip: false } }];
    });
    flag_repeats(entries);
    return entries
        .sort((a, b) => b.at - a.at || b.id - a.id)
        .map((entry) => {
            const { raw_ip, ...shown } = entry;
            void raw_ip; // never leaves the server: the page only gets the masked address
            return shown;
        });
}

export const security_logs_per_page = 25;

const date_pattern = /^\d{4}-\d{2}-\d{2}$/;

function first(value: string | string[] | undefined): string {
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

export function parse_security_log_filter(params: Record<string, string | string[] | undefined>): security_log_filter {
    const severity = first(params.severity);
    let from: string | null = date_pattern.test(first(params.from)) ? first(params.from) : null;
    let to: string | null = date_pattern.test(first(params.to)) ? first(params.to) : null;
    if (from && to && from > to) [from, to] = [to, from];
    const page = Number.parseInt(first(params.page), 10);

    return {
        severity: (security_severities as readonly string[]).includes(severity) ? (severity as security_severity) : null,
        q: first(params.q).slice(0, 100),
        from,
        to,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export function filter_security_logs(entries: security_log_entry[], filter: security_log_filter): security_log_entry[] {
    const q = filter.q.toLowerCase();
    return entries.filter((entry) => {
        if (filter.severity && entry.severity !== filter.severity) return false;
        if (q && ![entry.event, entry.account, entry.ip, entry.result].some((text) => text.toLowerCase().includes(q))) return false;
        const date = manila_date(entry.at);
        if (filter.from && date < filter.from) return false;
        if (filter.to && date > filter.to) return false;
        return true;
    });
}

export type security_log_stats = {
    failed_sign_ins: number;
    most_from_one_account: number;
    blocked_attempts: number;
    locked_accounts: number;
    successful_sign_ins: number;
};

// The four cards from the Figma frame, for the last 24 hours. Locked accounts counts locks in force now.
export async function security_log_stats(entries: security_log_entry[], now = Date.now()): Promise<security_log_stats> {
    const recent = entries.filter((entry) => entry.at > now - 24 * 3_600_000 && entry.at <= now);
    const failures = recent.filter((entry) => failed_kinds.includes(entry.kind));
    const per_account = Map.groupBy(failures, (entry) => entry.account);
    return {
        failed_sign_ins: failures.length,
        most_from_one_account: Math.max(0, ...[...per_account.values()].map((group) => group.length)),
        blocked_attempts: recent.filter((entry) => entry.result === "Blocked" || entry.result === "Account locked").length,
        locked_accounts: await count_locked_accounts(now),
        successful_sign_ins: recent.filter((entry) => entry.kind === "signed_in").length,
    };
}

export type security_logs_view = { now: number; stats: security_log_stats; matching: security_log_entry[] };

// Everything the page shows, read at one moment.
export async function get_security_logs_view(filter: security_log_filter, now = Date.now()): Promise<security_logs_view> {
    const entries = await list_security_logs();
    return { now, stats: await security_log_stats(entries, now), matching: filter_security_logs(entries, filter) };
}
