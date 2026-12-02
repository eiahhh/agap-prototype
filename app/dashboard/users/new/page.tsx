import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { User_form } from "@/components/admin/user_form";
import { require_super_admin } from "@/lib/auth/current_user";
import { user_role_options } from "@/lib/admin/user_form";

export const metadata: Metadata = {
    title: "AGAP | New User",
};

export default function new_user_page() {
    return (
        <main className="flex-1 px-6 py-10">
            <div className="mx-auto w-full max-w-[720px]">
                <Link href="/dashboard/users" className="text-[11px] font-semibold leading-[16.5px] text-agap-700 underline">
                    Back to users
                </Link>
                <p className="mt-6 text-[10px] font-semibold uppercase leading-[15px] tracking-[1px] text-agap-500">User management</p>
                <h1 className="pt-1.5 text-4xl font-normal leading-[43.2px] tracking-[-1.08px] text-agap-ink">New user</h1>
                <p className="pt-2 text-xs leading-[18px] text-agap-muted">
                    The account can sign in right away. Share the starting password with them privately.
                </p>

                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading…</p>}>
                    <New_user />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function New_user() {
    await require_super_admin();
    return (
        <div className="mt-8">
            <User_form role_options={user_role_options} />
        </div>
    );
}
