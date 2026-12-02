import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Account_actions } from "@/components/admin/account_actions";
import { User_form } from "@/components/admin/user_form";
import { user_role_options } from "@/lib/admin/user_form";
import { user_status_labels } from "@/lib/admin/user_list";
import { require_super_admin } from "@/lib/auth/current_user";
import { find_user_by_id, role_labels } from "@/lib/auth/demo_users";

export const metadata: Metadata = {
    title: "AGAP | Edit User",
};

export default function edit_user_page({ params, searchParams }: PageProps<"/dashboard/users/[id]/edit">) {
    return (
        <main className="flex-1 px-6 py-10">
            <div className="mx-auto w-full max-w-[720px]">
                <Link href="/dashboard/users" className="text-[11px] font-semibold leading-[16.5px] text-agap-700 underline">
                    Back to users
                </Link>
                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading account…</p>}>
                    <User_editor params={params} search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session and the URL, so it streams in behind the Suspense boundary.
async function User_editor({
    params,
    search_params,
}: {
    params: Promise<{ id: string }>;
    search_params: Promise<Record<string, string | string[] | undefined>>;
}) {
    const admin = await require_super_admin();
    const { id } = await params;
    const is_created = (await search_params).created === "1";
    const user = find_user_by_id(id);

    if (!user) {
        return (
            <>
                <h1 className="mt-6 text-4xl font-normal leading-[43.2px] tracking-[-1.08px] text-agap-ink">Account not found</h1>
                <p className="pt-2 text-xs leading-[18px] text-agap-muted">It may have been removed. Go back to the users list.</p>
            </>
        );
    }

    return (
        <>
            <p className="mt-6 text-[10px] font-semibold uppercase leading-[15px] tracking-[1px] text-agap-500">
                {role_labels[user.role]} · {user_status_labels[user.status]}
            </p>
            <h1 className="pt-1.5 text-4xl font-normal leading-[43.2px] tracking-[-1.08px] text-agap-ink">
                {user.name}
                {user.id === admin.id && <span className="text-agap-muted"> (you)</span>}
            </h1>
            {is_created && (
                <p role="status" className="mt-4 rounded-[10px] bg-agap-100 p-3 text-xs text-agap-900">
                    Account created. {user.name} can now sign in with {user.email}.
                </p>
            )}

            <section aria-labelledby="details-heading" className="mt-8">
                <h2 id="details-heading" className="mb-3 text-base font-medium text-agap-ink">
                    Details
                </h2>
                <User_form
                    key={user.id}
                    user_id={user.id}
                    initial_values={{ name: user.name, email: user.email, role: user.role, employee_id: user.employee_id }}
                    role_options={user_role_options}
                />
            </section>

            <section aria-labelledby="access-heading" className="mt-8">
                <h2 id="access-heading" className="mb-3 text-base font-medium text-agap-ink">
                    Access
                </h2>
                <Account_actions
                    key={`${user.id}-${user.status}`}
                    user_id={user.id}
                    name={user.name}
                    status={user.status}
                    is_self={user.id === admin.id}
                />
            </section>
        </>
    );
}
