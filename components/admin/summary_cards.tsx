import Link from "next/link";

export type admin_summary = {
    total_users: number;
    pending_requests: number;
    signed_in_users: number;
    password_resets: number;
};

// Headline numbers for the Super Admin: who has access, who is waiting, and who is online.
export function Summary_cards({ summary }: { summary: admin_summary }) {
    return (
        <section aria-labelledby="summary-heading" className="mt-8">
            <h2 id="summary-heading" className="text-base font-medium text-agap-ink">
                Portal at a glance
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Summary_card label="Total users" value={summary.total_users} hint="Accounts that can sign in" />
                <Summary_card
                    label="Pending account requests"
                    value={summary.pending_requests}
                    hint={summary.pending_requests > 0 ? "Waiting for your review" : "Nothing to review"}
                    is_highlighted={summary.pending_requests > 0}
                    action={
                        <Link
                            href="/dashboard/requests"
                            className="text-[11px] font-semibold leading-[16.5px] text-agap-700 underline"
                        >
                            Review account requests
                        </Link>
                    }
                />
                <Summary_card label="Signed in now" value={summary.signed_in_users} hint="Users with an open session" />
                <Summary_card
                    label="Password reset requests"
                    value={summary.password_resets}
                    hint="Handled by IT Staff"
                />
            </dl>
        </section>
    );
}

function Summary_card({
    label,
    value,
    hint,
    is_highlighted = false,
    action,
}: {
    label: string;
    value: number;
    hint: string;
    is_highlighted?: boolean;
    action?: React.ReactNode;
}) {
    return (
        <div
            className={`flex flex-col rounded-[10px] border-[0.8px] bg-agap-field p-5 ${
                is_highlighted ? "border-agap-500" : "border-agap-line"
            }`}
        >
            <dt className="text-[11px] leading-[16.5px] text-agap-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-medium text-agap-ink">{value}</dd>
            <dd className="mt-1 text-[11px] leading-[16.5px] text-agap-muted">{hint}</dd>
            {action && <dd className="mt-auto pt-3">{action}</dd>}
        </div>
    );
}
