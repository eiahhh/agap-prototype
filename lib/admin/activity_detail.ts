// Everything the detail page shows for one activity entry, with links only where the viewer may follow them.

import { activity_category_labels, activity_category_of, activity_href, activity_title } from "./activity_feed";
import { system_activity_labels, type system_activity_entry } from "./system_activity";
import { find_user_by_id, role_labels, type user_role } from "@/lib/auth/demo_users";
import { has_permission } from "@/lib/auth/permissions";
import { find_advisory } from "@/lib/cdrrmo/advisories";

export type activity_detail = {
    event_id: string; // EVT-0012
    title: string;
    action: string;
    category: string;
    actor: string;
    actor_role: string | null; // when the actor has an account
    actor_href: string | null; // their account page, for viewers who manage users
    actor_activity_href: string; // the feed filtered to this person
    at: number;
    detail: string | null;
    related: { label: string; href: string | null } | null;
};

export async function describe_activity(entry: system_activity_entry, viewer_role: user_role): Promise<activity_detail> {
    const actor_account = entry.actor_id ? await find_user_by_id(entry.actor_id) : null;
    const can_manage_users = await has_permission(viewer_role, "users.manage");

    return {
        event_id: `EVT-${String(entry.id).padStart(4, "0")}`,
        title: activity_title(entry),
        action: system_activity_labels[entry.kind],
        category: activity_category_labels[activity_category_of[entry.kind]],
        actor: entry.actor,
        actor_role: actor_account ? role_labels[actor_account.role] : null,
        actor_href: actor_account && can_manage_users ? `/dashboard/users/${actor_account.id}/edit` : null,
        actor_activity_href: activity_href({ q: "", category: null, actor: entry.actor, date: null, page: 1 }),
        at: entry.at,
        detail: entry.detail ?? null,
        related: await related_item(entry, viewer_role, can_manage_users),
    };
}

async function related_item(
    entry: system_activity_entry,
    viewer_role: user_role,
    can_manage_users: boolean,
): Promise<activity_detail["related"]> {
    if (!entry.target) return null;
    if (entry.target.type === "user") {
        const user = await find_user_by_id(entry.target.id);
        if (!user) return { label: "Account no longer exists", href: null };
        return { label: `${user.name} (${user.email})`, href: can_manage_users ? `/dashboard/users/${user.id}/edit` : null };
    }
    const item = await find_advisory(entry.target.id);
    if (!item) return { label: "Announcement no longer exists", href: null };
    return {
        label: item.title,
        href: (await has_permission(viewer_role, "announcements.draft")) ? `/dashboard/announcements/${item.id}` : null,
    };
}
