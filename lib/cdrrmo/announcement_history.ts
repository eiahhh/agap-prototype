// The timeline shown on an announcement's page.

import { find_users_by_ids } from "@/lib/auth/demo_users";
import type { advisory } from "./advisories";

const review_labels = {
    submitted: "Submitted for review",
    approved: "Approved",
    changes_requested: "Changes requested",
    reset: "Edited, so it needs review again",
} as const;

export type history_entry = { at: number; label: string; by?: string; detail?: string };

// Newest first.
export async function announcement_history(item: advisory): Promise<history_entry[]> {
    const ids = [...(item.review_log ?? []).map((event) => event.by), ...(item.revisions ?? []).map((revision) => revision.by), item.updated_by, item.archived_by];
    const users = await find_users_by_ids(ids.filter((id): id is string => Boolean(id)));
    const name = (user_id?: string) => (user_id ? (users.get(user_id)?.name ?? "Unknown user") : undefined);
    const entries: history_entry[] = [{ at: item.created_at, label: "Drafted" }];
    if (item.published_at !== undefined) entries.push({ at: item.published_at, label: "Published" });
    for (const event of item.review_log ?? []) {
        entries.push({ at: event.at, label: review_labels[event.action], by: name(event.by), detail: event.comment });
    }
    for (const revision of item.revisions ?? []) {
        entries.push({
            at: revision.at,
            label: "Updated and re-sent",
            by: name(revision.by),
            detail: `${revision.note} (was “${revision.previous.title}”)`,
        });
    }
    if (item.cancelled_at !== undefined) entries.push({ at: item.cancelled_at, label: "Cancelled", by: name(item.updated_by) });
    if (item.archived_at !== undefined) entries.push({ at: item.archived_at, label: "Archived", by: name(item.archived_by) });
    return entries.sort((first, second) => second.at - first.at);
}
