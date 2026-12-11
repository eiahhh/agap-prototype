// Security signals for IT Staff, read from the system activity log.

import { list_all_activity, type system_activity_entry, type system_activity_kind } from "@/lib/admin/system_activity";
import { list_users } from "@/lib/auth/demo_users";

const minute = 60_000;
const day = 24 * 60 * minute;

// This many failed sign-ins for one email inside the window reads as someone guessing passwords.
export const burst_attempts = 3;
export const burst_window_ms = 15 * minute;

export type security_alert = {
    id: string;
    at: number;
    severity: "high" | "medium";
    title: string;
    detail: string;
    activity_id: number; // the activity entry to open for the full story
};

export type failed_sign_in_group = {
    email: string;
    attempts: number;
    last_attempt_at: number;
    has_account: boolean;
    activity_id: number; // latest attempt
};

export type security_overview = {
    now: number;
    alerts: security_alert[];
    failed_sign_ins: { total: number; by_email: failed_sign_in_group[] };
};

// Account and access changes worth a second look, even when they were intended.
const watched_changes: Partial<Record<system_activity_kind, string>> = {
    permissions_updated: "Role permissions changed",
    user_deactivated: "Account deactivated",
    password_reset: "Password reset by an administrator",
};

export async function get_security_overview(now = Date.now(), limit = 6): Promise<security_overview> {
    const recent = (await list_all_activity()).filter((entry) => entry.at > now - day && entry.at <= now);
    // A lockout is the attempt that tripped the lock, so it counts as a failure too.
    const failures = recent.filter((entry) => entry.kind === "sign_in_failed" || entry.kind === "account_locked");
    const emails = new Set((await list_users()).map((user) => user.email));

    return {
        now,
        alerts: [...burst_alerts(failures, emails), ...change_alerts(recent)].sort((a, b) => b.at - a.at).slice(0, limit),
        failed_sign_ins: { total: failures.length, by_email: group_failures(failures, emails).slice(0, limit) },
    };
}

// `emails` are the addresses that have an account.
function group_failures(failures: system_activity_entry[], emails: ReadonlySet<string>): failed_sign_in_group[] {
    const groups = new Map<string, failed_sign_in_group>();
    for (const entry of failures) {
        const email = entry.actor.toLowerCase();
        const group = groups.get(email);
        if (group) {
            group.attempts += 1;
            if (entry.at >= group.last_attempt_at) {
                group.last_attempt_at = entry.at;
                group.activity_id = entry.id;
            }
        } else {
            groups.set(email, {
                email,
                attempts: 1,
                last_attempt_at: entry.at,
                has_account: emails.has(email),
                activity_id: entry.id,
            });
        }
    }
    return [...groups.values()].sort((a, b) => b.last_attempt_at - a.last_attempt_at);
}

// One alert per email whose failures reach burst_attempts inside burst_window_ms, at the attempt that tipped it over.
function burst_alerts(failures: system_activity_entry[], emails: ReadonlySet<string>): security_alert[] {
    const by_email = Map.groupBy(failures, (entry) => entry.actor.toLowerCase());
    const alerts: security_alert[] = [];

    for (const [email, entries] of by_email) {
        const sorted = [...entries].sort((a, b) => a.at - b.at);
        for (let index = burst_attempts - 1; index < sorted.length; index += 1) {
            const window_start = sorted[index - (burst_attempts - 1)];
            if (sorted[index].at - window_start.at > burst_window_ms) continue;

            const in_burst = sorted.filter((entry) => entry.at >= window_start.at && entry.at <= window_start.at + burst_window_ms);
            const latest = in_burst.at(-1)!;
            const has_account = emails.has(email);
            alerts.push({
                id: `burst-${email}`,
                at: latest.at,
                severity: "high",
                title: `${in_burst.length} failed sign-ins in ${burst_window_ms / minute} minutes`,
                detail: has_account ? `${email} · possible password guessing` : `${email} · no account with this email`,
                activity_id: latest.id,
            });
            break;
        }
    }
    return alerts;
}

function change_alerts(entries: system_activity_entry[]): security_alert[] {
    return entries.flatMap((entry) => {
        const title = watched_changes[entry.kind];
        if (!title) return [];
        return [
            {
                id: `change-${entry.id}`,
                at: entry.at,
                severity: "medium" as const,
                title,
                detail: entry.detail ? `${entry.actor} · ${entry.detail}` : `By ${entry.actor}`,
                activity_id: entry.id,
            },
        ];
    });
}
