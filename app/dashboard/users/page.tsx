import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Add_user_dialog } from "@/components/admin/add_user_dialog";
import {
    admin_card_class,
    admin_outline_button_class,
    eyebrow_class,
    page_subtitle_class,
    page_title_class,
    row_button_padding,
} from "@/components/admin/admin_styles";
import { User_filters } from "@/components/admin/user_filters";
import { Users_table } from "@/components/admin/users_table";
import { user_role_options } from "@/lib/admin/user_form";
import {
    count_users,
    filter_users,
    parse_user_filter,
    user_status_labels,
    users_href,
    users_per_page,
    type user_filter,
} from "@/lib/admin/user_list";
import { require_permission } from "@/lib/auth/current_user";
import { list_users, user_statuses } from "@/lib/auth/demo_users";
import { paginate } from "@/lib/cdrrmo/records";

export const metadata: Metadata = {
    title: "AGAP | User Management",
};

const status_options = user_statuses.map((status) => ({ value: status, label: user_status_labels[status] }));

export default function users_page({ searchParams }: PageProps<"/dashboard/users">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className={eyebrow_class}>Role-based access</p>
                        <h1 className={page_title_class}>User management</h1>
                        <p className={page_subtitle_class}>Create, edit, activate, or deactivate authorized accounts.</p>
                    </div>
                    <Add_user_dialog role_options={user_role_options} />
                </div>

                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading users…</p>}>
                    <Users search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session and the URL, so it streams in behind the Suspense boundary.
async function Users({ search_params }: { search_params: Promise<Record<string, string | string[] | undefined>> }) {
    const admin = await require_permission("users.manage");
    const filter = parse_user_filter(await search_params);
    const users = await list_users();
    const counts = count_users(users);
    const matching = filter_users(users, filter);
    const { rows, page, pages } = paginate(matching, filter.page, users_per_page);
    const is_filtered = Boolean(filter.q || filter.role || filter.status);

    return (
        <>
            <dl className="grid grid-cols-2 gap-3.5 pt-6 lg:grid-cols-4">
                <Stat label="Total accounts" value={counts.total} hint="Demonstration data" />
                <Stat label="Active" value={counts.active} hint="Can sign in" />
                <Stat label="Pending approval" value={counts.pending} hint="Waiting for approval" />
                <Stat label="Inactive" value={counts.deactivated} hint="Access suspended" />
            </dl>

            <section aria-label="Users" className={`mt-5 p-[22px] ${admin_card_class}`}>
                <User_filters filter={filter} role_options={user_role_options} status_options={status_options} />

                <div className="pt-[15px]">
                    {rows.length === 0 ? (
                        <div className="py-10 text-center">
                            <p className="text-xs text-agap-muted">
                                {is_filtered ? "No users match these filters." : "No accounts yet."}
                            </p>
                            {is_filtered && (
                                <Link href="/dashboard/users" className="mt-2 inline-block text-[11px] font-semibold text-agap-700 underline">
                                    Clear filters
                                </Link>
                            )}
                        </div>
                    ) : (
                        <Users_table users={rows} current_user_id={admin.id} />
                    )}
                </div>

                {pages > 1 && <Pagination filter={filter} page={page} pages={pages} total={matching.length} />}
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

function Pagination({ filter, page, pages, total }: { filter: user_filter; page: number; pages: number; total: number }) {
    const link_class = `${admin_outline_button_class} ${row_button_padding}`;
    const first = (page - 1) * users_per_page + 1;
    const last = Math.min(page * users_per_page, total);
    return (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 border-t-[0.8px] border-agap-line pt-4">
            <p className="text-[11px] leading-[16.5px] text-agap-muted">
                Showing {first}–{last} of {total}
            </p>
            <div className="flex gap-2">
                {page > 1 && (
                    <Link href={users_href({ ...filter, page: page - 1 })} className={link_class}>
                        Previous
                    </Link>
                )}
                {page < pages && (
                    <Link href={users_href({ ...filter, page: page + 1 })} className={link_class}>
                        Next
                    </Link>
                )}
            </div>
        </nav>
    );
}
