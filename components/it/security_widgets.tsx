import Link from "next/link";
import { admin_card_class, admin_outline_button_class, eyebrow_class } from "@/components/admin/admin_styles";
import type { security_overview } from "@/lib/it/security";

// The two cards under the stat row in the Figma "IT - DASHBOARD" frame: the event list ("Service events")
// shows security alerts, and the status list ("Core services") shows failed sign-ins by email.

const clock_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
const date_clock_format = new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
});
const day_format = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });

// "9:42 AM" today, "Dec 3, 9:42 PM" on other days (Manila time).
export function format_event_time(at: number, now: number): string {
    return day_format.format(at) === day_format.format(now) ? clock_format.format(at) : date_clock_format.format(at);
}

const severity_dot = { high: "bg-agap-danger", medium: "bg-agap-warn" } as const;

export function Security_widgets({ overview }: { overview: security_overview }) {
    return (
        <div className="grid grid-cols-1 items-start gap-5 pt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Security_events overview={overview} />
            <Failed_sign_ins overview={overview} />
        </div>
    );
}

function Card_heading({ id, eyebrow, title, action }: { id: string; eyebrow: string; title: string; action?: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <div>
                <p className={eyebrow_class}>{eyebrow}</p>
                <h2 id={id} className="pt-1 text-lg leading-[23.4px] text-agap-ink">
                    {title}
                </h2>
            </div>
            {action}
        </div>
    );
}

function Security_events({ overview }: { overview: security_overview }) {
    return (
        <section aria-labelledby="security-events-heading" className={`p-[22px] ${admin_card_class}`}>
            <Card_heading
                id="security-events-heading"
                eyebrow="Recent activity"
                title="Security events"
                action={
                    <Link href="/dashboard/activity" className={admin_outline_button_class}>
                        View details
                    </Link>
                }
            />
            {overview.alerts.length === 0 ? (
                <p className="pt-5 text-[11px] leading-[16.5px] text-agap-muted">No security events in the last 24 hours.</p>
            ) : (
                <ul className="pt-5">
                    {overview.alerts.map((alert) => (
                        <li key={alert.id} className="border-t-[0.8px] border-agap-line first:border-t-0">
                            <Link
                                href={`/dashboard/activity/${alert.activity_id}`}
                                className="flex items-center gap-3 rounded-[6px] px-0.5 py-3.5 outline-none transition hover:bg-agap-50 focus-visible:ring-2 focus-visible:ring-agap-700/30"
                            >
                                <span aria-hidden className={`size-[7px] shrink-0 rounded-full ${severity_dot[alert.severity]}`} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[11px] font-bold leading-[16.5px] text-agap-ink">{alert.title}</span>
                                    <span className="block truncate text-[9px] leading-[13.5px] text-agap-muted">
                                        {alert.detail} · {format_event_time(alert.at, overview.now)}
                                    </span>
                                </span>
                                {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size icon from the Figma frame */}
                                <img src="/it/icon_arrow_right.svg" alt="" width={14} height={18} className="shrink-0" />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function Failed_sign_ins({ overview }: { overview: security_overview }) {
    const { total, by_email } = overview.failed_sign_ins;

    return (
        <section aria-labelledby="failed-sign-ins-heading" className={`p-[22px] ${admin_card_class}`}>
            <Card_heading id="failed-sign-ins-heading" eyebrow="Sign-in security" title="Failed sign-ins" />
            {by_email.length === 0 ? (
                <p className="pt-5 text-[11px] leading-[16.5px] text-agap-muted">No failed sign-ins in the last 24 hours.</p>
            ) : (
                <ul className="flex flex-col gap-[3px] pt-5">
                    {by_email.map((group) => (
                        <li key={group.email}>
                            <Link
                                href={`/dashboard/activity/${group.activity_id}`}
                                className="flex items-start justify-between gap-3 rounded-[10px] bg-agap-50 p-[13px] outline-none transition hover:bg-agap-100 focus-visible:ring-2 focus-visible:ring-agap-700/30"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-[10px] leading-[15px] text-agap-ink">{group.email}</span>
                                    <span className="block text-[9px] leading-[13.5px] text-agap-muted">
                                        {group.has_account ? "" : "No account · "}Last {format_event_time(group.last_attempt_at, overview.now)}
                                    </span>
                                </span>
                                <span className="shrink-0 text-[10px] font-bold leading-[15px] text-agap-700">
                                    {group.attempts} {group.attempts === 1 ? "attempt" : "attempts"}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex items-center justify-between gap-3 pt-4 text-[10px] leading-[15px]">
                <p className="text-agap-muted">{total} in the last 24 hours</p>
                <Link href="/dashboard/activity?category=sign_ins" className="font-semibold text-agap-700 underline hover:text-agap-900">
                    View all
                </Link>
            </div>
        </section>
    );
}
