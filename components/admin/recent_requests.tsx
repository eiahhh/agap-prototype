import Link from "next/link";
import { format_time_ago } from "@/components/cdrrmo/inbox_notifications";
import { Widget_card } from "@/components/cdrrmo/widget_card";
import type { account_request, account_request_status } from "@/lib/auth/account_requests";
import { role_labels } from "@/lib/auth/demo_users";

const status_labels: Record<account_request_status, string> = {
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
};

const status_badge_class: Record<account_request_status, string> = {
    pending: "bg-amber-100 text-amber-900",
    approved: "bg-agap-100 text-agap-900",
    rejected: "bg-red-100 text-red-900",
};

// The latest account requests from the register page, whatever their status.
export function Recent_requests({ requests, now }: { requests: account_request[]; now: number }) {
    return (
        <section aria-labelledby="recent-requests-heading" className="mt-8">
            <h2 id="recent-requests-heading" className="text-base font-medium text-agap-ink">
                Recent account requests
            </h2>
            <Widget_card
                title="Latest requests"
                className="mt-3"
                action={
                    <Link
                        href="/dashboard/requests"
                        className="text-[10px] font-semibold leading-[15px] text-agap-700 underline hover:text-agap-900"
                    >
                        View pending
                    </Link>
                }
            >
                {requests.length === 0 ? (
                    <p className="text-center text-xs text-agap-muted">No account requests yet.</p>
                ) : (
                    <ul className="flex flex-col divide-y-[0.8px] divide-agap-line">
                        {requests.map((request) => (
                            <li key={request.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-agap-ink">{request.full_name}</p>
                                    <p className="truncate text-[11px] leading-[16.5px] text-agap-muted">
                                        {role_labels[request.role]} · {format_time_ago(request.created_at, now)}
                                    </p>
                                </div>
                                <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${status_badge_class[request.status]}`}
                                >
                                    {status_labels[request.status]}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </Widget_card>
        </section>
    );
}
