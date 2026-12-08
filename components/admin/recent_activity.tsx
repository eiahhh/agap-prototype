import { format_time_ago } from "@/components/cdrrmo/inbox_notifications";
import { Widget_card } from "@/components/cdrrmo/widget_card";
import {
    system_activity_labels,
    type system_activity_entry,
    type system_activity_kind,
} from "@/lib/admin/system_activity";

const kind_dot_class: Record<system_activity_kind, string> = {
    signed_in: "bg-agap-500",
    signed_out: "bg-agap-muted",
    account_requested: "bg-amber-500",
    account_approved: "bg-agap-700",
    account_rejected: "bg-red-500",
    password_reset_requested: "bg-orange-500",
    user_created: "bg-agap-700",
    user_updated: "bg-agap-500",
    user_deactivated: "bg-red-500",
    user_reactivated: "bg-agap-700",
    user_approved: "bg-agap-700",
    permissions_updated: "bg-amber-500",
    sign_in_failed: "bg-red-500",
    account_locked: "bg-red-500",
    unauthorized_access: "bg-orange-500",
    session_revoked: "bg-orange-500",
    user_locked: "bg-red-500",
    user_unlocked: "bg-agap-700",
    unlock_denied: "bg-red-500",
    maintenance_started: "bg-agap-warn",
    maintenance_ended: "bg-agap-700",
    maintenance_message_updated: "bg-agap-500",
    backup_created: "bg-agap-700",
    backup_restored: "bg-agap-warn",
    pubmat_downloaded: "bg-agap-500",
    announcement_published: "bg-agap-700",
    announcement_cancelled: "bg-red-500",
    announcement_approved: "bg-agap-500",
    announcement_changes_requested: "bg-amber-500",
    records_exported: "bg-agap-muted",
    password_reset: "bg-orange-500",
};

// What has happened across the portal lately: sign-ins, account requests and reviews.
export function Recent_activity({ entries, now }: { entries: system_activity_entry[]; now: number }) {
    return (
        <section aria-labelledby="recent-activity-heading" className="mt-8">
            <h2 id="recent-activity-heading" className="text-base font-medium text-agap-ink">
                Recent system activity
            </h2>
            <Widget_card title="Activity" className="mt-3">
                {entries.length === 0 ? (
                    <p className="text-center text-xs text-agap-muted">No activity yet.</p>
                ) : (
                    <ul className="flex flex-col divide-y-[0.8px] divide-agap-line">
                        {entries.map((entry, index) => (
                            <li key={`${entry.at}-${index}`} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                                <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${kind_dot_class[entry.kind]}`} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="truncate text-xs font-medium text-agap-ink">{entry.actor}</p>
                                        <p className="shrink-0 text-[10px] text-agap-muted">{format_time_ago(entry.at, now)}</p>
                                    </div>
                                    <p className="text-[11px] leading-[16.5px] text-agap-muted">
                                        {system_activity_labels[entry.kind]}
                                        {entry.detail && <> · {entry.detail}</>}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </Widget_card>
        </section>
    );
}
