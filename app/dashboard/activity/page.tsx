import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Activity_feed, Category_chips } from "@/components/admin/activity_feed";
import { Activity_filters } from "@/components/admin/activity_filters";
import {
    admin_card_class,
    admin_outline_button_class,
    eyebrow_class,
    page_subtitle_class,
    page_title_class,
    row_button_padding,
} from "@/components/admin/admin_styles";
import {
    activity_actors,
    activity_href,
    activity_per_page,
    activity_stats,
    filter_activity,
    group_by_day,
    parse_activity_filter,
} from "@/lib/admin/activity_feed";
import { list_all_activity } from "@/lib/admin/system_activity";
import { require_permission } from "@/lib/auth/current_user";
import { paginate } from "@/lib/cdrrmo/records";

export const metadata: Metadata = {
    title: "AGAP | System Activity",
};

export default function activity_page({ searchParams }: PageProps<"/dashboard/activity">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className={eyebrow_class}>Audit trail</p>
                        <h1 className={page_title_class}>System activity</h1>
                        <p className={page_subtitle_class}>Chronological record of who did what across AGAP.</p>
                    </div>
                    <span className="rounded-full bg-agap-100 px-[9px] py-[4.6px] text-[9px] font-semibold leading-[13.5px] text-agap-700">
                        Live · demonstration data
                    </span>
                </div>

                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading activity…</p>}>
                    <Activity search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session and the URL, so it streams in behind the Suspense boundary.
async function Activity({ search_params }: { search_params: Promise<Record<string, string | string[] | undefined>> }) {
    await require_permission("system.logs");
    const filter = parse_activity_filter(await search_params);
    const entries = await list_all_activity();
    const stats = activity_stats(entries);
    const matching = filter_activity(entries, filter);
    const { rows, page, pages } = paginate(matching, filter.page, activity_per_page);
    const is_filtered = Boolean(filter.q || filter.category || filter.actor || filter.date);

    return (
        <>
            <dl className="grid grid-cols-2 gap-3.5 pt-6 lg:grid-cols-4">
                <Stat label="Events today" value={stats.today} hint="Since 12:00 AM" />
                <Stat label="Account changes" value={stats.account_changes} hint="Last 48 hours" />
                <Stat label="Role changes" value={stats.role_changes} hint="Last 48 hours" />
                <Stat label="Failed sign-ins" value={stats.failed_sign_ins} hint="Last 24 hours" />
            </dl>

            <section aria-label="Activity" className={`mt-5 p-[23px] ${admin_card_class}`}>
                <div className="flex flex-col gap-2.5">
                    <Activity_filters filter={filter} actors={activity_actors(entries)} />
                    <Category_chips filter={filter} />
                </div>

                <div className="pt-[15px]">
                    {rows.length === 0 ? (
                        <div className="py-10 text-center">
                            <p className="text-xs text-agap-muted">{is_filtered ? "No activity matches these filters." : "No activity yet."}</p>
                            {is_filtered && (
                                <Link href="/dashboard/activity" className="mt-2 inline-block text-[11px] font-semibold text-agap-700 underline">
                                    Clear filters
                                </Link>
                            )}
                        </div>
                    ) : (
                        <Activity_feed days={group_by_day(rows)} />
                    )}
                </div>

                {pages > 1 && (
                    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 border-t-[0.8px] border-agap-line pt-4">
                        <p className="text-[11px] leading-[16.5px] text-agap-muted">
                            Showing {(page - 1) * activity_per_page + 1}–{Math.min(page * activity_per_page, matching.length)} of {matching.length}
                        </p>
                        <div className="flex gap-2">
                            {page > 1 && (
                                <Link href={activity_href({ ...filter, page: page - 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
                                    Previous
                                </Link>
                            )}
                            {page < pages && (
                                <Link href={activity_href({ ...filter, page: page + 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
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
        <div className={`flex flex-col p-[19px] ${admin_card_class}`}>
            <dt className="text-[9px] leading-[13.5px] text-agap-muted">{label}</dt>
            <dd className="py-[3px] text-[26px] font-bold leading-[39px] text-agap-ink">{value}</dd>
            <dd className="text-[8px] leading-3 text-agap-500">{hint}</dd>
        </div>
    );
}
