import Link from "next/link";
import { format_time_ago } from "@/components/cdrrmo/inbox_notifications";
import { Widget_card } from "@/components/cdrrmo/widget_card";
import type { security_overview } from "@/lib/it/security";

const severity_class = {
    high: { dot: "bg-agap-danger", badge: "bg-agap-danger-soft text-agap-danger", label: "High" },
    medium: { dot: "bg-amber-500", badge: "bg-amber-50 text-amber-700", label: "Review" },
} as const;

const view_all_class = "text-[10px] font-semibold leading-[15px] text-agap-700 underline hover:text-agap-900";

// Recent security alerts and failed sign-ins from the last 24 hours, side by side.
export function Security_widgets({ overview }: { overview: security_overview }) {
    return (
        <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
            <div className="min-w-0">
                <Security_alerts overview={overview} />
            </div>
            <div className="min-w-0">
                <Failed_sign_ins overview={overview} />
            </div>
        </div>
    );
}

function Security_alerts({ overview }: { overview: security_overview }) {
    return (
        <section aria-labelledby="security-alerts-heading" className="mt-8">
            <h2 id="security-alerts-heading" className="text-base font-medium text-agap-ink">
                Recent security alerts
            </h2>
            <Widget_card title="Last 24 hours" className="mt-3">
                {overview.alerts.length === 0 ? (
                    <p className="text-center text-xs text-agap-muted">No security alerts.</p>
                ) : (
                    <ul className="flex flex-col divide-y-[0.8px] divide-agap-line">
                        {overview.alerts.map((alert) => {
                            const style = severity_class[alert.severity];
                            return (
                                <li key={alert.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                                    <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${style.dot}`} />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-baseline justify-between gap-2">
                                            <Link
                                                href={`/dashboard/activity/${alert.activity_id}`}
                                                className="truncate text-xs font-medium text-agap-ink hover:underline"
                                            >
                                                {alert.title}
                                            </Link>
                                            <p className="shrink-0 text-[10px] text-agap-muted">{format_time_ago(alert.at, overview.now)}</p>
                                        </div>
                                        <p className="flex items-center gap-2 text-[11px] leading-[16.5px] text-agap-muted">
                                            <span className={`rounded-full px-1.5 py-px text-[9px] font-semibold ${style.badge}`}>{style.label}</span>
                                            <span className="truncate">{alert.detail}</span>
                                        </p>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Widget_card>
        </section>
    );
}

function Failed_sign_ins({ overview }: { overview: security_overview }) {
    const { total, by_email } = overview.failed_sign_ins;

    return (
        <section aria-labelledby="failed-sign-ins-heading" className="mt-8">
            <h2 id="failed-sign-ins-heading" className="text-base font-medium text-agap-ink">
                Failed sign-ins
            </h2>
            <Widget_card
                title={`${total} in the last 24 hours`}
                className="mt-3"
                action={
                    <Link href="/dashboard/activity?category=sign_ins" className={view_all_class}>
                        View all
                    </Link>
                }
            >
                {by_email.length === 0 ? (
                    <p className="text-center text-xs text-agap-muted">No failed sign-ins.</p>
                ) : (
                    <table className="w-full text-left text-[11px] leading-[16.5px]">
                        <thead className="text-[10px] text-agap-muted">
                            <tr>
                                <th scope="col" className="pb-2 font-medium">Email</th>
                                <th scope="col" className="pb-2 text-right font-medium">Attempts</th>
                                <th scope="col" className="pb-2 text-right font-medium">Last attempt</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y-[0.8px] divide-agap-line">
                            {by_email.map((group) => (
                                <tr key={group.email}>
                                    <td className="max-w-0 py-2 pr-2">
                                        <Link
                                            href={`/dashboard/activity/${group.activity_id}`}
                                            className="block truncate font-medium text-agap-ink hover:underline"
                                        >
                                            {group.email}
                                        </Link>
                                        {!group.has_account && <span className="text-[10px] text-agap-muted">No account</span>}
                                    </td>
                                    <td className="py-2 text-right font-semibold text-agap-ink">{group.attempts}</td>
                                    <td className="whitespace-nowrap py-2 pl-2 text-right text-agap-muted">
                                        {format_time_ago(group.last_attempt_at, overview.now)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </Widget_card>
        </section>
    );
}
