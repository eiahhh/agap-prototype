import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Users_table } from "@/components/admin/users_table";
import { input_field_class, label_class, primary_button_class } from "@/components/auth/form_styles";
import { filter_users, parse_user_filter, user_status_labels, users_href, users_per_page, type user_filter } from "@/lib/admin/user_list";
import { require_super_admin } from "@/lib/auth/current_user";
import { list_users, role_labels, user_roles, user_statuses } from "@/lib/auth/demo_users";
import { paginate } from "@/lib/cdrrmo/records";

export const metadata: Metadata = {
    title: "AGAP | User Management",
};

export default function users_page({ searchParams }: PageProps<"/dashboard/users">) {
    return (
        <main className="flex-1 px-6 py-10">
            <div className="mx-auto w-full max-w-[1120px]">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-[10px] font-semibold uppercase leading-[15px] tracking-[1px] text-agap-500">Super Admin</p>
                        <h1 className="pt-1.5 text-4xl font-normal leading-[43.2px] tracking-[-1.08px] text-agap-ink">User management</h1>
                        <p className="pt-2 text-xs leading-[18px] text-agap-muted">Everyone who has an account on the portal.</p>
                    </div>
                    <Link href="/dashboard/users/new" className={`h-10 text-xs ${primary_button_class}`}>
                        Add user
                    </Link>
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
    const admin = await require_super_admin();
    const filter = parse_user_filter(await search_params);
    const matching = filter_users(list_users(), filter);
    const { rows, page, pages } = paginate(matching, filter.page, users_per_page);
    const is_filtered = Boolean(filter.q || filter.role || filter.status);

    return (
        <>
            <User_filters filter={filter} />

            <section aria-labelledby="users-heading" className="mt-6 rounded-[10px] border-[0.8px] border-agap-line bg-agap-field p-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 id="users-heading" className="text-sm font-medium text-agap-ink">
                        {matching.length} {matching.length === 1 ? "user" : "users"}
                        {is_filtered && " match your filters"}
                    </h2>
                    {is_filtered && (
                        <Link href="/dashboard/users" className="text-[11px] font-semibold text-agap-700 underline">
                            Clear filters
                        </Link>
                    )}
                </div>
                {rows.length === 0 ? (
                    <p className="py-6 text-center text-xs text-agap-muted">No users match these filters.</p>
                ) : (
                    <Users_table users={rows} current_user_id={admin.id} />
                )}
            </section>

            {pages > 1 && <Pagination filter={filter} page={page} pages={pages} />}
        </>
    );
}

function User_filters({ filter }: { filter: user_filter }) {
    return (
        <form
            role="search"
            aria-label="Filter users"
            action="/dashboard/users"
            className="mt-8 grid grid-cols-2 gap-3 rounded-[10px] border-[0.8px] border-agap-line bg-agap-field p-4 sm:grid-cols-4"
        >
            <div className="col-span-2">
                <label htmlFor="q" className={`block ${label_class}`}>
                    Search
                </label>
                <input
                    id="q"
                    name="q"
                    type="search"
                    defaultValue={filter.q}
                    placeholder="Name, email or employee ID"
                    className={`mt-1 ${input_field_class} h-9`}
                />
            </div>
            <div>
                <label htmlFor="role" className={`block ${label_class}`}>
                    Role
                </label>
                <select id="role" name="role" defaultValue={filter.role ?? ""} className={`mt-1 ${input_field_class} h-9`}>
                    <option value="">All roles</option>
                    {user_roles.map((role) => (
                        <option key={role} value={role}>
                            {role_labels[role]}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="status" className={`block ${label_class}`}>
                    Status
                </label>
                <select id="status" name="status" defaultValue={filter.status ?? ""} className={`mt-1 ${input_field_class} h-9`}>
                    <option value="">Any status</option>
                    {user_statuses.map((status) => (
                        <option key={status} value={status}>
                            {user_status_labels[status]}
                        </option>
                    ))}
                </select>
            </div>
            <div className="col-span-2 flex justify-end sm:col-span-4">
                <button type="submit" className={`h-9 text-[11px] ${primary_button_class}`}>
                    Apply filters
                </button>
            </div>
        </form>
    );
}

function Pagination({ filter, page, pages }: { filter: user_filter; page: number; pages: number }) {
    const link_class =
        "rounded-[8px] border-[0.8px] border-agap-line bg-white px-3 py-1.5 text-[11px] font-semibold text-agap-ink hover:border-agap-700";
    return (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-[11px] text-agap-muted">
            {page > 1 ? (
                <Link href={users_href({ ...filter, page: page - 1 })} className={link_class}>
                    Previous
                </Link>
            ) : (
                <span />
            )}
            <span>
                Page {page} of {pages}
            </span>
            {page < pages ? (
                <Link href={users_href({ ...filter, page: page + 1 })} className={link_class}>
                    Next
                </Link>
            ) : (
                <span />
            )}
        </nav>
    );
}
