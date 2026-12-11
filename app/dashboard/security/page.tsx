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
import { Security_log_filters } from "@/components/it/security_log_filters";
import { Security_log_table } from "@/components/it/security_log_table";
import { require_permission } from "@/lib/auth/current_user";
import { paginate } from "@/lib/cdrrmo/records";
import {
    get_security_logs_view,
    is_security_filtered,
    parse_security_log_filter,
    security_logs_href,
    security_logs_per_page,
} from "@/lib/it/security_logs";

export const metadata: Metadata = {
    title: "AGAP | Security Logs",
};

// Figma "IT - SECURITY LOGS" (and its Critical, Warning, Info and Success filter states).
export default function security_logs_page({ searchParams }: PageProps<"/dashboard/security">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <Suspense
                    fallback={
                        <>
                            <Page_head />
                            <p className="mt-8 text-xs text-agap-muted">Loading security logs…</p>
                        </>
                    }
                >
                    <Security_logs search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

function Page_head({ locked_accounts = 0 }: { locked_accounts?: number }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
                <p className={eyebrow_class}>Security</p>
                <h1 className={page_title_class}>Security logs</h1>
                <p className={page_subtitle_class}>Authentication and access events. IP addresses are partially masked.</p>
            </div>
            {locked_accounts > 0 && (
                <span className="rounded-full bg-agap-warn-soft px-[9px] py-[5px] text-[9px] font-semibold leading-[13.5px] text-agap-warn">
                    {locked_accounts} locked account{locked_accounts === 1 ? "" : "s"}
                </span>
            )}
        </div>
    );
}

// Reads the session and the URL, so it streams in behind the Suspense boundary.
async function Security_logs({ search_params }: { search_params: Promise<Record<string, string | string[] | undefined>> }) {
    await require_permission("system.logs");
    const filter = parse_security_log_filter(await search_params);
    const { now, stats, matching } = await get_security_logs_view(filter);
    const { rows, page, pages } = paginate(matching, filter.page, security_logs_per_page);

    return (
        <>
            <Page_head locked_accounts={stats.locked_accounts} />

            <dl className="grid grid-cols-2 gap-3.5 pt-6 lg:grid-cols-4">
                <Stat
                    label="Failed sign-ins (24h)"
                    value={stats.failed_sign_ins}
                    hint={stats.most_from_one_account > 1 ? `${stats.most_from_one_account} from one account` : "No repeats"}
                />
                <Stat label="Blocked attempts" value={stats.blocked_attempts} hint="Automatic" />
                <Stat label="Locked accounts" value={stats.locked_accounts} hint="Reset required" />
                <Stat label="Successful sign-ins" value={stats.successful_sign_ins} hint="Last 24 hours" />
            </dl>

            <section aria-label="Security logs" className={`mt-5 p-[22px] ${admin_card_class}`}>
                <Security_log_filters filter={filter} />

                <div className="pt-[15px]">
                    {matching.length === 0 ? (
                        <div className="py-10 text-center">
                            <p className="text-xs text-agap-muted">{is_security_filtered(filter) ? "No security events match these filters." : "No security events yet."}</p>
                            {is_security_filtered(filter) && (
                                <Link href="/dashboard/security" className="mt-2 inline-block text-[11px] font-semibold text-agap-700 underline">
                                    Clear filters
                                </Link>
                            )}
                        </div>
                    ) : (
                        <Security_log_table entries={rows} now={now} />
                    )}
                </div>

                {pages > 1 && (
                    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 border-t-[0.8px] border-agap-line pt-4">
                        <p className="text-[11px] leading-[16.5px] text-agap-muted">
                            Showing {(page - 1) * security_logs_per_page + 1}–{Math.min(page * security_logs_per_page, matching.length)} of {matching.length}
                        </p>
                        <div className="flex gap-2">
                            {page > 1 && (
                                <Link href={security_logs_href({ ...filter, page: page - 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
                                    Previous
                                </Link>
                            )}
                            {page < pages && (
                                <Link href={security_logs_href({ ...filter, page: page + 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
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
