"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { require_permission } from "@/lib/auth/current_user";
import {
    archive_advisory,
    cancel_advisory,
    create_advisory,
    find_advisory,
    publish_advisory,
    restore_advisory,
    revise_advisory,
    update_advisory,
} from "@/lib/cdrrmo/advisories";
import {
    safe_return_path,
    validate_advisory_form,
    validate_revision_form,
    type advisory_form_state,
} from "@/lib/cdrrmo/advisory_form";
import { add_notification } from "@/lib/cdrrmo/notifications";

// Actions can be called directly with a POST, not only from the page,
// so each one checks for CDRRMO personnel again instead of trusting the page.
export async function save_advisory(
    advisory_id: string,
    _previous_state: advisory_form_state,
    form_data: FormData,
): Promise<advisory_form_state> {
    const user = await require_permission("announcements.draft");
    const result = validate_advisory_form(form_data);
    if ("field_errors" in result) return result;

    if (!await update_advisory(advisory_id, result.input, user.id)) {
        return { form_error: "This advisory was already published or cancelled, so it can't be edited." };
    }
    redirect(safe_return_path(form_data.get("return_to")));
}

export async function create_advisory_action(
    _previous_state: advisory_form_state,
    form_data: FormData,
): Promise<advisory_form_state> {
    const user = await require_permission("announcements.draft");
    const result = validate_advisory_form(form_data);
    if ("field_errors" in result) return result;

    await create_advisory(result.input, user.id);
    redirect(safe_return_path(form_data.get("return_to")));
}

// Updates a published notice and re-sends it to every channel.
export async function revise_advisory_action(
    advisory_id: string,
    _previous_state: advisory_form_state,
    form_data: FormData,
): Promise<advisory_form_state> {
    const user = await require_permission("announcements.draft");
    const result = validate_revision_form(form_data);
    if ("field_errors" in result) return result;

    if (!await revise_advisory(advisory_id, result.content, result.note, user.id)) {
        return { form_error: "Only published notices can be updated. This one may have been archived." };
    }
    await add_notification({
        kind: "advisory",
        title: "Announcement updated",
        body: `“${result.content.title}” was updated and re-sent: ${result.note}`,
        href: `/dashboard/announcements/${advisory_id}`,
        actor_id: user.id,
    });
    redirect(safe_return_path(form_data.get("return_to")));
}

export async function publish_advisory_action(form_data: FormData) {
    const user = await require_permission("announcements.publish");
    const advisory_id = String(form_data.get("advisory_id") ?? "");
    if (!advisory_id) return;

    if (await publish_advisory(advisory_id, user.id)) {
        await add_notification({
            kind: "advisory",
            title: "Advisory published",
            body: `“${(await find_advisory(advisory_id))!.title}” is now being sent to the portal, SMS, Facebook and schools.`,
            href: `/dashboard/announcements/${advisory_id}`,
            actor_id: user.id,
        });
    }
    refresh();
}

export async function cancel_advisory_action(form_data: FormData) {
    const user = await require_permission("announcements.draft");
    const advisory_id = String(form_data.get("advisory_id") ?? "");
    if (!advisory_id) return;

    if (await cancel_advisory(advisory_id, user.id)) {
        await add_notification({
            kind: "advisory",
            title: "Advisory cancelled",
            body: `“${(await find_advisory(advisory_id))!.title}” was cancelled and will not be sent.`,
            href: `/dashboard/announcements/${advisory_id}`,
            actor_id: user.id,
        });
    }
    refresh();
}

export async function archive_advisory_action(form_data: FormData) {
    const user = await require_permission("announcements.draft");
    const advisory_id = String(form_data.get("advisory_id") ?? "");
    if (!advisory_id) return;

    await archive_advisory(advisory_id, user.id);
    refresh();
}

export async function restore_advisory_action(form_data: FormData) {
    await require_permission("announcements.draft");
    const advisory_id = String(form_data.get("advisory_id") ?? "");
    if (!advisory_id) return;

    await restore_advisory(advisory_id);
    refresh();
}
