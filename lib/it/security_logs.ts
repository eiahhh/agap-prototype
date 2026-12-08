// Security logs for IT Staff: failed sign-ins, lockouts, password resets and refused page visits,
// with severity, IP and date filters, and repeated failed attempts flagged by account and by IP.

import { list_all_activity, type system_activity_entry, type system_activity_kind } from "@/lib/admin/system_activity";
import { unknown_ip } from "@/lib/auth/client_ip";
import { find_user_by_email, find_user_by_id, type user_role } from "@/lib/auth/demo_users";
import { manila_date } from "@/lib/cdrrmo/weather_history";
import { burst_attempts, burst_window_ms } from "./security";
import { security_severities, type security_event, type security_log_filter, type security_severity } from "./security_log_filter";

export * from "./security_log_filter";

export type security_log_entry = {
    id: number; // the system activity entry
    at: number;
    event: security_event;
    severity: security_severity;
    account: string; // name, or the email that was typed
    email: string | null;
    role: user_role | null;
    ip: string;
    detail: string;
    repeated_by: { account: boolean; ip: boolean }; // part of a run of failed sign-ins
};

const event_of: Partial<Record<system_activity_kind, security_event>> = {
    sign_in_failed: "failed_sign_in",
    account_locked: "lockout",
    password_reset: "password_reset",
    password_reset_requested: "password_reset",
    unauthorized_access: "unauthorized_access",
};

function to_entry(entry: system_activity_entry, event: security_event): security_log_entry {
    const account = entry.actor_id ? find_user_by_id(entry.actor_id) : find_user_by_email(entry.actor);
    const detail =
        event === "unauthorized_access"
            ? `Tried to open ${entry.detail ?? "a restricted page"}`
            : entry.kind === "password_reset"
              ? `Reset ${entry.detail ?? "a password"} by an administrator`
              : entry.kind === "password_reset_requested"
                ? "Requested a password reset"
                : event === "lockout"
                  ? "Locked for 15 minutes after repeated failed sign-ins"
                  : (entry.detail ?? (account ? "Wrong password" : "No account with this email"));
    return {
        id: entry.id,
        at: entry.at,
        event,
        severity: base_severity(entry.kind),
        account: account?.name ?? entry.actor,
        email: account?.email ?? (entry.actor.includes("@") ? entry.actor.toLowerCase() : null),
        role: account?.role ?? null,
        ip: entry.ip ?? unknown_ip,
        detail,
        repeated_by: { account: false, ip: false },
    };
}

function base_severity(kind: system_activity_kind): security_severity {
    if (kind === "account_locked") return "high";
    if (kind === "unauthorized_access" || kind === "password_reset") return "medium";
    return "low";
}

// Flags every failed sign-in that sits in a run of burst_attempts or more inside burst_window_ms,
// once grouped by account and once by IP. Flagged attempts become high severity.
function flag_repeats(entries: security_log_entry[]) {
    const failures = entries.filter((entry) => entry.event === "failed_sign_in");
    const mark = (key_of: (entry: security_log_entry) => string | null, field: "account" | "ip") => {
        const groups = Map.groupBy(failures, (entry) => key_of(entry) ?? "");
        for (const [key, group] of groups) {
            if (!key) continue;
            const sorted = [...group].sort((a, b) => a.at - b.at);
            let start = 0;
            for (let end = 0; end < sorted.length; end += 1) {
                while (sorted[end].at - sorted[start].at > burst_window_ms) start += 1;
                if (end - start + 1 >= burst_attempts) for (let index = start; index <= end; index += 1) sorted[index].repeated_by[field] = true;
            }
        }
    };
    mark((entry) => (entry.email ?? entry.account).toLowerCase(), "account");
    mark((entry) => (entry.ip === unknown_ip ? null : entry.ip), "ip");
    for (const entry of failures) if (entry.repeated_by.account || entry.repeated_by.ip) entry.severity = "high";
}

// Every security event, newest first.
export function list_security_logs(): security_log_entry[] {
    const entries = list_all_activity().flatMap((entry) => {
        const event = event_of[entry.kind];
        return event ? [to_entry(entry, event)] : [];
    });
    flag_repeats(entries);
    return entries.sort((a, b) => b.at - a.at || b.id - a.id);
}

export const security_logs_per_page = 25;

const date_pattern = /^\d{4}-\d{2}-\d{2}$/;
const ip_pattern = /^[0-9a-fA-F.:]{1,45}$/;

function first(value: string | string[] | undefined): string {
    return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

export function parse_security_log_filter(params: Record<string, string | string[] | undefined>): security_log_filter {
    const severity = first(params.severity);
    const ip = first(params.ip);
    let from: string | null = date_pattern.test(first(params.from)) ? first(params.from) : null;
    let to: string | null = date_pattern.test(first(params.to)) ? first(params.to) : null;
    if (from && to && from > to) [from, to] = [to, from];
    const page = Number.parseInt(first(params.page), 10);

    return {
        severity: (security_severities as readonly string[]).includes(severity) ? (severity as security_severity) : null,
        ip: ip_pattern.test(ip) ? ip : null,
        from,
        to,
        page: Number.isInteger(page) && page > 0 ? page : 1,
    };
}

export function filter_security_logs(entries: security_log_entry[], filter: security_log_filter): security_log_entry[] {
    return entries.filter((entry) => {
        if (filter.severity && entry.severity !== filter.severity) return false;
        if (filter.ip && !entry.ip.toLowerCase().includes(filter.ip.toLowerCase())) return false;
        const date = manila_date(entry.at);
        if (filter.from && date < filter.from) return false;
        if (filter.to && date > filter.to) return false;
        return true;
    });
}

export type security_log_stats = { failed_sign_ins: number; lockouts: number; unauthorized: number; repeated_sources: number };

// The summary cards, all for the last 24 hours. Repeated sources counts accounts and IPs with a flagged run.
export function security_log_stats(entries: security_log_entry[], now = Date.now()): security_log_stats {
    const recent = entries.filter((entry) => entry.at > now - 24 * 3_600_000 && entry.at <= now);
    const sources = new Set<string>();
    for (const entry of recent) {
        if (entry.repeated_by.account) sources.add(`account:${(entry.email ?? entry.account).toLowerCase()}`);
        if (entry.repeated_by.ip) sources.add(`ip:${entry.ip}`);
    }
    return {
        failed_sign_ins: recent.filter((entry) => entry.event === "failed_sign_in").length,
        lockouts: recent.filter((entry) => entry.event === "lockout").length,
        unauthorized: recent.filter((entry) => entry.event === "unauthorized_access").length,
        repeated_sources: sources.size,
    };
}

export type security_logs_view = { now: number; stats: security_log_stats; matching: security_log_entry[] };

// Everything the page shows, read at one moment.
export function get_security_logs_view(filter: security_log_filter, now = Date.now()): security_logs_view {
    const entries = list_security_logs();
    return { now, stats: security_log_stats(entries, now), matching: filter_security_logs(entries, filter) };
}
