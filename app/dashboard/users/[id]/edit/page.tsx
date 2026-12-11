import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Account_actions } from "@/components/admin/account_actions";
import { admin_card_class, eyebrow_class, page_subtitle_class, page_title_class } from "@/components/admin/admin_styles";
import { User_details_form } from "@/components/admin/user_details_form";
import { user_role_options } from "@/lib/admin/user_form";
import { format_last_active, initials, user_status_labels } from "@/lib/admin/user_list";
import { require_permission } from "@/lib/auth/current_user";
import { find_user_by_id, role_labels } from "@/lib/auth/demo_users";

export const metadata: Metadata = {
    title: "AGAP | Edit User",
};

export default function edit_user_page({ params }: PageProps<"/dashboard/users/[id]/edit">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[760px]">
                <Link href="/dashboard/users" className="text-[11px] font-semibold leading-[16.5px] text-agap-700 underline">
                    Back to user management
                </Link>
                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading account…</p>}>
                    <User_editor params={params} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function User_editor({ params }: { params: Promise<{ id: string }> }) {
    const admin = await require_permission("users.manage");
    const { id } = await params;
    const user = await find_user_by_id(id);

    if (!user) {
        return (
            <div className="pt-6">
                <h1 className={page_title_class}>Account not found</h1>
                <p className={page_subtitle_class}>It may have been removed. Go back to user management.</p>
            </div>
        );
    }

    return (
        <>
            <div className="flex items-center gap-4 pt-6">
                <span
                    aria-hidden
                    className="grid size-14 shrink-0 place-items-center rounded-full bg-agap-700 text-base font-bold text-white"
                >
                    {initials(user.name)}
                </span>
                <div className="min-w-0">
                    <p className={eyebrow_class}>
                        {role_labels[user.role]} · {user_status_labels[user.status]}
                    </p>
                    <h1 className={`${page_title_class} truncate`}>
                        {user.name}
                        {user.id === admin.id && <span className="text-agap-muted"> (you)</span>}
                    </h1>
                    <p className="pt-0.5 text-[11px] leading-[16.5px] text-agap-muted">
                        {user.email} · Last active: {format_last_active(user.last_signed_in_at)}
                    </p>
                </div>
            </div>

            <section aria-labelledby="details-heading" className={`mt-6 p-[22px] ${admin_card_class}`}>
                <h2 id="details-heading" className="pb-[15px] text-base font-medium text-agap-ink">
                    Details
                </h2>
                <User_details_form
                    user_id={user.id}
                    initial_values={{ name: user.name, email: user.email, role: user.role, employee_id: user.employee_id }}
                    role_options={user_role_options}
                />
            </section>

            <section aria-labelledby="security-heading" className={`mt-5 p-[22px] ${admin_card_class}`}>
                <h2 id="security-heading" className="pb-[15px] text-base font-medium text-agap-ink">
                    Access and password
                </h2>
                <Account_actions user_id={user.id} name={user.name} status={user.status} is_self={user.id === admin.id} />
            </section>
        </>
    );
}
