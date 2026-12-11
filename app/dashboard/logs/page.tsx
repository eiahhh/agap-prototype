import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
    admin_card_class,
    admin_outline_button_class,
    eyebrow_class,
    page_subtitle_class,
    page_title_class,
    row_button_padding,
} from "@/components/admin/admin_styles";
import { Action_chips, User_log_filters } from "@/components/it/user_log_filters";
import { User_log_table } from "@/components/it/user_log_table";
import { require_permission } from "@/lib/auth/current_user";
import { role_labels, user_roles } from "@/lib/auth/demo_users";
import { paginate } from "@/lib/cdrrmo/records";
import { get_user_logs_view, is_filtered, parse_user_log_filter, user_logs_href, user_logs_per_page, user_logs_query } from "@/lib/it/user_logs";

export const metadata: Metadata = {
    title: "AGAP | User Logs",
};

// Styled after the Figma "IT - SECURITY LOGS" frame.
export default function user_logs_page({ searchParams }: PageProps<"/dashboard/logs">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <p className={eyebrow_class}>Security</p>
                <h1 className={page_title_class}>User logs</h1>
                <p className={page_subtitle_class}>Sign-ins, sign-outs and the pages each account opens.</p>

                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading logs…</p>}>
                    <User_logs search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session and the URL, so it streams in behind the Suspense boundary.
async function User_logs({ search_params }: { search_params: Promise<Record<string, string | string[] | undefined>> }) {
    await require_permission("system.logs");
    const filter = parse_user_log_filter(await search_params);
    const { now, stats, people, matching } = await get_user_logs_view(filter);
    const { rows, page, pages } = paginate(matching, filter.page, user_logs_per_page);
    const query = user_logs_query({ ...filter, page: 1 });

    return (
        <>
            <dl className="grid grid-cols-2 gap-3.5 pt-6 lg:grid-cols-4">
                <Stat label="Sign-ins (24h)" value={stats.sign_ins} hint="Successful" />
                <Stat label="Failed sign-ins (24h)" value={stats.failed_sign_ins} hint="Wrong password or unknown email" />
                <Stat label="Page visits (24h)" value={stats.page_views} hint="Repeat visits within 5 minutes count once" />
                <Stat label="Active users (24h)" value={stats.active_users} hint="Accounts that did anything" />
            </dl>

            <section aria-label="User logs" className={`mt-5 p-[23px] ${admin_card_class}`}>
                <div className="flex flex-col gap-3">
                    <User_log_filters filter={filter} people={people} roles={user_roles.map((role) => ({ key: role, label: role_labels[role] }))} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Action_chips filter={filter} />
                        {/* A plain link so the browser downloads the file; it carries the same filters, without the page. */}
                        <a
                            href={query ? `/dashboard/logs/export?${query}` : "/dashboard/logs/export"}
                            download
                            className={`${admin_outline_button_class} ${row_button_padding}`}
                        >
                            Export CSV ({matching.length})
                        </a>
                    </div>
                </div>

                <div className="pt-[15px]">
                    {matching.length === 0 ? (
                        <div className="py-10 text-center">
                            <p className="text-xs text-agap-muted">{is_filtered(filter) ? "No logs match these filters." : "No logs yet."}</p>
                            {is_filtered(filter) && (
                                <Link href="/dashboard/logs" className="mt-2 inline-block text-[11px] font-semibold text-agap-700 underline">
                                    Clear filters
                                </Link>
                            )}
                        </div>
                    ) : (
                        <User_log_table entries={rows} now={now} />
                    )}
                </div>

                {pages > 1 && (
                    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 border-t-[0.8px] border-agap-line pt-4">
                        <p className="text-[11px] leading-[16.5px] text-agap-muted">
                            Showing {(page - 1) * user_logs_per_page + 1}–{Math.min(page * user_logs_per_page, matching.length)} of {matching.length}
                        </p>
                        <div className="flex gap-2">
                            {page > 1 && (
                                <Link href={user_logs_href({ ...filter, page: page - 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
                                    Previous
                                </Link>
                            )}
                            {page < pages && (
                                <Link href={user_logs_href({ ...filter, page: page + 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
                                    Next
                                </Link>
                            )}
                        </div>
                    </nav>
                )}
            </section>
        </>
    );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
    return (
        <div className={`flex flex-col p-[18px] ${admin_card_class}`}>
            <dt className="text-[9px] leading-[13.5px] text-agap-muted">{label}</dt>
            <dd className="py-[3px] text-[26px] font-bold leading-[39px] text-agap-ink">{value}</dd>
            <dd className="text-[8px] leading-3 text-agap-500">{hint}</dd>
        </div>
    );
}
