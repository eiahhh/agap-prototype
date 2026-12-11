import type { Metadata } from "next";
import { Suspense } from "react";
import { Roles_editor } from "@/components/admin/roles_editor";
import { require_permission } from "@/lib/auth/current_user";
import { list_users, user_roles, type user_role } from "@/lib/auth/demo_users";
import { get_permissions } from "@/lib/auth/permissions";

export const metadata: Metadata = {
    title: "AGAP | Roles & Permissions",
};

export default function roles_page() {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <Suspense fallback={<p className="text-xs text-agap-muted">Loading roles…</p>}>
                    <Roles />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function Roles() {
    await require_permission("roles.manage");
    const users = await list_users();
    const user_counts = Object.fromEntries(
        user_roles.map((role) => [role, users.filter((user) => user.role === role && user.status !== "deactivated").length]),
    ) as Record<user_role, number>;

    return <Roles_editor initial_matrix={await get_permissions()} user_counts={user_counts} />;
}
