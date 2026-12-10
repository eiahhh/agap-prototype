// Class suspension advisories, stored in the advisories table. Revisions and the review trail are
// kept as JSON on the row. Each change reads the row locked, changes it and writes it back in one
// transaction, so two officers acting at once can't overwrite each other.

import { record_activity, type system_activity_kind } from "@/lib/admin/system_activity";
import { find_user_by_id } from "@/lib/auth/demo_users";
import { db, to_ms, to_ms_or_undefined, to_timestamp, type db_row, type db_runner } from "@/lib/db/client";
import type { delivery_channel } from "./announcement_tracker";
import { rainfall_warning_labels } from "./weather";
import { get_weather_history } from "@/lib/weather/store";

export const advisory_levels = ["all", "preschool_to_elementary", "preschool_to_high_school", "college"] as const;
export type advisory_level = (typeof advisory_levels)[number];

export const advisory_level_labels: Record<advisory_level, string> = {
    all: "All levels, public and private",
    preschool_to_elementary: "Preschool to Elementary",
    preschool_to_high_school: "Preschool to Senior High School",
    college: "College and graduate school",
};

export function is_advisory_level(value: string): value is advisory_level {
    return (advisory_levels as readonly string[]).includes(value);
}

export type advisory_status = "draft" | "scheduled" | "published" | "cancelled";

export const advisory_status_labels: Record<advisory_status, string> = {
    draft: "Draft",
    scheduled: "Scheduled",
    published: "Published",
    cancelled: "Cancelled",
};

export type advisory = {
    id: string;
    title: string;
    level: advisory_level;
    coverage: string; // e.g. "Citywide" or a list of barangays
    message: string;
    status: advisory_status;
    scheduled_for?: number; // only for "scheduled"
    created_at: number;
    updated_at: number;
    published_at?: number;
    cancelled_at?: number;
    updated_by?: string;
    failed_channels?: delivery_channel[]; // channels that failed to deliver after publishing
    revisions?: advisory_revision[]; // updates made after publishing, oldest first
    last_sent_at?: number; // when the latest version went out (publish or update)
    archived_at?: number; // archived notices keep their status but leave the active lists
    archived_by?: string;
    review?: advisory_review; // unset until the notice is submitted for review
    review_log?: review_event[]; // every submit, decision and reset, oldest first
};

// A draft or scheduled notice must be approved by a different CDRRMO officer before it can be published.
export type review_state = "in_review" | "approved" | "changes_requested";

export type advisory_review = {
    state: review_state;
    submitted_by: string;
    submitted_at: number;
    decided_by?: string;
    decided_at?: number;
};

export type review_event = {
    at: number;
    by: string;
    action: "submitted" | "approved" | "changes_requested" | "reset";
    comment?: string;
};

export type advisory_revision = {
    at: number;
    by: string;
    note: string; // what changed, as written by the officer
    previous: Pick<advisory, "title" | "level" | "coverage" | "message">;
};

export type advisory_content = Omit<advisory_input, "scheduled_for">;

export type advisory_input = {
    title: string;
    level: advisory_level;
    coverage: string;
    message: string;
    scheduled_for?: number; // set = scheduled, unset = draft
};

const columns = `id, title, level, coverage, message, status, scheduled_for, created_at, updated_at, published_at, cancelled_at,
    updated_by, failed_channels, revisions, last_sent_at, archived_at, archived_by, review, review_log`;

function parse_json<T>(value: unknown): T {
    return (typeof value === "string" ? JSON.parse(value) : value) as T;
}

function from_row(row: db_row): advisory {
    const item: advisory = {
        id: String(row.id),
        title: String(row.title),
        level: row.level as advisory_level,
        coverage: String(row.coverage),
        message: String(row.message),
        status: row.status as advisory_status,
        created_at: to_ms(row.created_at),
        updated_at: to_ms(row.updated_at),
    };
    const optional_times = { scheduled_for: row.scheduled_for, published_at: row.published_at, cancelled_at: row.cancelled_at, last_sent_at: row.last_sent_at, archived_at: row.archived_at };
    for (const [name, value] of Object.entries(optional_times)) {
        const ms = to_ms_or_undefined(value);
        if (ms !== undefined) (item as Record<string, unknown>)[name] = ms;
    }
    if (row.updated_by !== null && row.updated_by !== undefined) item.updated_by = String(row.updated_by);
    if (row.archived_by !== null && row.archived_by !== undefined) item.archived_by = String(row.archived_by);
    if (Array.isArray(row.failed_channels)) item.failed_channels = row.failed_channels as delivery_channel[];
    const revisions = parse_json<advisory_revision[]>(row.revisions);
    if (revisions?.length) item.revisions = revisions;
    const review = parse_json<advisory_review | null>(row.review);
    if (review) item.review = review;
    const review_log = parse_json<review_event[]>(row.review_log);
    if (review_log?.length) item.review_log = review_log;
    return item;
}

function row_values(item: advisory): unknown[] {
    return [
        item.id,
        item.title,
        item.level,
        item.coverage,
        item.message,
        item.status,
        to_timestamp(item.scheduled_for),
        to_timestamp(item.created_at),
        to_timestamp(item.updated_at),
        to_timestamp(item.published_at),
        to_timestamp(item.cancelled_at),
        item.updated_by ?? null,
        item.failed_channels ?? null,
        JSON.stringify(item.revisions ?? []),
        to_timestamp(item.last_sent_at),
        to_timestamp(item.archived_at),
        item.archived_by ?? null,
        item.review ? JSON.stringify(item.review) : null,
        JSON.stringify(item.review_log ?? []),
    ];
}

const placeholders = Array.from({ length: 19 }, (_, index) => `$${index + 1}`).join(", ");

async function insert_advisory(item: advisory, runner: db_runner = db()) {
    await runner.query(`insert into advisories (${columns}) values (${placeholders})`, row_values(item));
}

async function save_advisory(item: advisory, runner: db_runner) {
    const names = columns.split(",").map((name) => name.trim());
    const sets = names.slice(1).map((name, index) => `${name} = $${index + 2}`).join(", ");
    await runner.query(`update advisories set ${sets} where id = $1`, row_values(item));
}

function is_uuid(id: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

// Runs change on the advisory with the row locked, and saves it when change returns a truthy
// "should save" flag. Returns change's result, or `missing` when there is no such advisory.
async function change_advisory<R>(id: string, missing: R, change: (item: advisory) => { save: boolean; result: R }): Promise<R> {
    if (!is_uuid(id)) return missing;
    return db().transaction(async (tx) => {
        const [row] = await tx.query(`select ${columns} from advisories where id = $1 for update`, [id]);
        if (!row) return missing;
        const item = from_row(row);
        const { save, result } = change(item);
        if (save) await save_advisory(item, tx);
        return result;
    });
}

const minute = 60_000;
const hour = 60 * minute;

// Sample advisories so the dashboard has something to show on first load.
export async function seed_advisories(now: number = Date.now()) {
    const samples: Array<Omit<advisory, "id" | "updated_at">> = [
        {
            title: "Suspension of classes due to heavy rainfall",
            level: "preschool_to_high_school",
            coverage: "Citywide",
            message:
                "Due to the Yellow Rainfall Warning issued by PAGASA, face-to-face classes from Preschool to Senior High School in public and private schools are suspended this afternoon. Schools may shift to modular or online learning.",
            status: "scheduled",
            scheduled_for: now + 45 * minute,
            created_at: now - 50 * minute,
            updated_by: "u_cdrrmo",
            review: {
                state: "approved",
                submitted_by: "u_cdrrmo",
                submitted_at: now - 48 * minute,
                decided_by: "u_cdrrmo_head",
                decided_at: now - 40 * minute,
            },
            review_log: [
                { at: now - 48 * minute, by: "u_cdrrmo", action: "submitted" },
                { at: now - 40 * minute, by: "u_cdrrmo_head", action: "approved", comment: "Matches the Yellow warning. Approved." },
            ],
        },
        {
            title: "Suspension of classes in flood-prone barangays",
            level: "all",
            coverage: "Salitran II, Paliparan III",
            message:
                "Classes at all levels in schools within Barangays Salitran II and Paliparan III are suspended tomorrow due to rising water levels along the Julian River.",
            status: "draft",
            created_at: now - 20 * minute,
            updated_by: "u_cdrrmo",
            review: { state: "in_review", submitted_by: "u_cdrrmo", submitted_at: now - 15 * minute },
            review_log: [{ at: now - 15 * minute, by: "u_cdrrmo", action: "submitted" }],
        },
        {
            title: "Afternoon class suspension: heat index advisory",
            level: "preschool_to_elementary",
            coverage: "Citywide",
            message: "Face-to-face classes for Preschool to Elementary are suspended from 12:00 NN due to a high heat index.",
            status: "draft",
            created_at: now - 3 * hour,
            updated_by: "u_cdrrmo_head",
            review: { state: "in_review", submitted_by: "u_cdrrmo_head", submitted_at: now - 2 * hour },
            review_log: [{ at: now - 2 * hour, by: "u_cdrrmo_head", action: "submitted" }],
        },
        {
            title: "Suspension of afternoon classes, Preschool to Elementary",
            level: "preschool_to_elementary",
            coverage: "Citywide",
            message: "Afternoon face-to-face classes for Preschool to Elementary are suspended today due to continuous rain.",
            status: "published",
            published_at: now - 8 * minute,
            created_at: now - 40 * minute,
        },
        {
            title: "Suspension of classes in Barangay Sampaloc IV",
            level: "all",
            coverage: "Sampaloc IV",
            message: "Classes at all levels in Barangay Sampaloc IV are suspended due to drainage overflow along the main road.",
            status: "published",
            published_at: now - 2 * hour,
            created_at: now - 150 * minute,
            failed_channels: ["facebook"],
        },
        {
            title: "Suspension of classes, College level",
            level: "college",
            coverage: "Citywide",
            message: "College classes are suspended this morning. This advisory was withdrawn after the rainfall warning was lowered.",
            status: "cancelled",
            cancelled_at: now - 5 * hour,
            created_at: now - 6 * hour,
        },
    ];
    samples.push(...(await past_suspensions(now)));
    for (const sample of samples) {
        const updated_at = sample.published_at ?? sample.cancelled_at ?? sample.created_at;
        await insert_advisory({ ...sample, id: crypto.randomUUID(), updated_at });
    }
}

// Past suspensions for the high-risk days in the weather history, published at 5:00 AM.
// Ones older than 14 days are archived.
// The oldest high-risk day is left without one, so the weather page has a missed day to point out.
async function past_suspensions(now: number): Promise<Array<Omit<advisory, "id" | "updated_at">>> {
    const high_risk_days = (await get_weather_history(30, now))
        .slice(0, -1) // today is covered by the samples above
        .filter((day) => day.risk === "high" || day.risk === "critical")
        .slice(1);

    return high_risk_days.map((day) => {
        const published_at = day.day_start + 5 * hour;
        const is_critical = day.risk === "critical";
        return {
            title: is_critical ? "Suspension of classes due to torrential rain" : "Suspension of classes due to heavy rainfall",
            level: is_critical ? "all" : "preschool_to_high_school",
            coverage: "Citywide",
            message: `Due to the ${rainfall_warning_labels[day.rainfall_warning]} issued by PAGASA, face-to-face classes are suspended today. Schools may shift to modular or online learning.`,
            status: "published",
            published_at,
            created_at: published_at - 30 * minute,
            // Older notices have been tidied away into the archive.
            ...(now - published_at > 14 * 24 * hour ? { archived_at: published_at + 2 * 24 * hour, archived_by: "u_cdrrmo" } : {}),
        };
    });
}

// Puts the sample advisories back. Used by tests.
export async function reset_advisories(now: number = Date.now()) {
    await db().query("delete from advisories");
    await seed_advisories(now);
}

// Used by a backup restore (lib/it/backups.ts): swaps in a saved copy of every advisory.
export async function replace_advisories(saved: readonly advisory[], tx: db_runner = db()) {
    await tx.query("delete from advisories");
    for (const item of saved) await insert_advisory(item, tx);
}

export function is_pending(item: advisory): boolean {
    return item.status === "draft" || item.status === "scheduled";
}

// Drafts and scheduled advisories awaiting review. Scheduled ones come first, soonest first,
// then drafts with the most recently edited first.
export async function list_pending_advisories(): Promise<advisory[]> {
    return (await list_advisories()).filter(is_pending).sort((first, second) => {
        if (first.status !== second.status) return first.status === "scheduled" ? -1 : 1;
        if (first.status === "scheduled") return first.scheduled_for! - second.scheduled_for!;
        return second.updated_at - first.updated_at;
    });
}

// Oldest first, in the order they were created.
export async function list_advisories(): Promise<advisory[]> {
    return (await db().query(`select ${columns} from advisories order by created_at, id`)).map(from_row);
}

export async function find_advisory(id: string): Promise<advisory | null> {
    if (!is_uuid(id)) return null;
    const [row] = await db().query(`select ${columns} from advisories where id = $1`, [id]);
    return row ? from_row(row) : null;
}

export async function create_advisory(input: advisory_input, author_id: string, now: number = Date.now()): Promise<advisory> {
    const item: advisory = {
        id: crypto.randomUUID(),
        ...input,
        status: input.scheduled_for === undefined ? "draft" : "scheduled",
        created_at: now,
        updated_at: now,
        updated_by: author_id,
    };
    if (item.scheduled_for === undefined) delete item.scheduled_for;
    await insert_advisory(item);
    return item;
}

// Edits a draft or scheduled advisory. Returns false when it is unknown or already published/cancelled,
// so a sent advisory can't be rewritten after the fact.
export function update_advisory(id: string, input: advisory_input, editor_id: string, now: number = Date.now()): Promise<boolean> {
    return change_advisory(id, false, (item) => {
        if (!is_pending(item)) return { save: false, result: false };
        item.title = input.title;
        item.level = input.level;
        item.coverage = input.coverage;
        item.message = input.message;
        item.scheduled_for = input.scheduled_for;
        item.status = input.scheduled_for === undefined ? "draft" : "scheduled";
        item.updated_at = now;
        item.updated_by = editor_id;
        // A reviewer approved the old wording, not this one, so it has to be reviewed again.
        if (item.review && item.review.state !== "changes_requested") {
            item.review = undefined;
            item.review_log = [...(item.review_log ?? []), { at: now, by: editor_id, action: "reset" }];
        }
        return { save: true, result: true };
    });
}

export function is_approved(item: advisory): boolean {
    return item.review?.state === "approved";
}

// Key announcement steps also go to the system activity log (the Super Admin's audit trail).
async function log_announcement(kind: system_activity_kind, item: advisory, actor_id: string, now: number) {
    await record_activity(
        { kind, actor: (await find_user_by_id(actor_id))?.name ?? "CDRRMO", actor_id, detail: item.title, target: { type: "announcement", id: item.id } },
        now,
    );
}

// Only approved notices can be published.
export async function publish_advisory(id: string, publisher_id: string, now: number = Date.now()): Promise<boolean> {
    const published = await change_advisory<advisory | null>(id, null, (item) => {
        if (!is_pending(item) || !is_approved(item)) return { save: false, result: null };
        item.status = "published";
        item.published_at = now;
        item.scheduled_for = undefined;
        item.updated_at = now;
        item.updated_by = publisher_id;
        return { save: true, result: item };
    });
    if (!published) return false;
    await log_announcement("announcement_published", published, publisher_id, now);
    return true;
}

export async function cancel_advisory(id: string, canceller_id: string, now: number = Date.now()): Promise<boolean> {
    const cancelled = await change_advisory<advisory | null>(id, null, (item) => {
        if (!is_pending(item)) return { save: false, result: null };
        item.status = "cancelled";
        item.cancelled_at = now;
        item.updated_at = now;
        item.updated_by = canceller_id;
        return { save: true, result: item };
    });
    if (!cancelled) return false;
    await log_announcement("announcement_cancelled", cancelled, canceller_id, now);
    return true;
}

// Updates a notice that was already published, and re-sends it. The note says what changed,
// and the previous wording is kept so the history shows exactly what was corrected.
export function revise_advisory(id: string, content: advisory_content, note: string, editor_id: string, now: number = Date.now()): Promise<boolean> {
    return change_advisory(id, false, (item) => {
        if (item.status !== "published" || is_archived(item)) return { save: false, result: false };
        const previous = { title: item.title, level: item.level, coverage: item.coverage, message: item.message };
        item.revisions = [...(item.revisions ?? []), { at: now, by: editor_id, note, previous }];
        item.title = content.title;
        item.level = content.level;
        item.coverage = content.coverage;
        item.message = content.message;
        item.last_sent_at = now;
        item.failed_channels = undefined;
        item.updated_at = now;
        item.updated_by = editor_id;
        return { save: true, result: true };
    });
}

// Delivery reports: the channels that failed to send this notice (empty when all went out).
export function record_failed_channels(id: string, channels: readonly delivery_channel[]): Promise<boolean> {
    return change_advisory(id, false, (item) => {
        item.failed_channels = channels.length > 0 ? [...channels] : undefined;
        return { save: true, result: true };
    });
}

export function is_archived(item: advisory): boolean {
    return item.archived_at !== undefined;
}

// Only notices that are finished (published or cancelled) can be archived. Drafts and scheduled
// notices still need a decision, so they have to be published or cancelled first.
export function archive_advisory(id: string, archiver_id: string, now: number = Date.now()): Promise<boolean> {
    return change_advisory(id, false, (item) => {
        if (is_pending(item) || is_archived(item)) return { save: false, result: false };
        item.archived_at = now;
        item.archived_by = archiver_id;
        return { save: true, result: true };
    });
}

export function restore_advisory(id: string): Promise<boolean> {
    return change_advisory(id, false, (item) => {
        if (!is_archived(item)) return { save: false, result: false };
        item.archived_at = undefined;
        item.archived_by = undefined;
        return { save: true, result: true };
    });
}

// Sends a draft or scheduled notice to another officer for review.
export function submit_for_review(id: string, submitter_id: string, now: number = Date.now()): Promise<boolean> {
    return change_advisory(id, false, (item) => {
        if (!is_pending(item) || item.review?.state === "in_review" || item.review?.state === "approved") return { save: false, result: false };
        item.review = { state: "in_review", submitted_by: submitter_id, submitted_at: now };
        item.review_log = [...(item.review_log ?? []), { at: now, by: submitter_id, action: "submitted" }];
        return { save: true, result: true };
    });
}

export type review_decision_result = "ok" | "not_found" | "not_in_review" | "own_submission" | "comment_required";

// Approves a notice, or sends it back with a comment. Officers can't decide on their own submissions.
export async function decide_review(
    id: string,
    decision: "approved" | "changes_requested",
    reviewer_id: string,
    comment: string,
    now: number = Date.now(),
): Promise<review_decision_result> {
    let decided: advisory | null = null;
    const result = await change_advisory<review_decision_result>(id, "not_found", (item) => {
        if (!is_pending(item) || item.review?.state !== "in_review") return { save: false, result: "not_in_review" };
        if (item.review.submitted_by === reviewer_id) return { save: false, result: "own_submission" };
        if (decision === "changes_requested" && !comment) return { save: false, result: "comment_required" };
        item.review = { ...item.review, state: decision, decided_by: reviewer_id, decided_at: now };
        item.review_log = [...(item.review_log ?? []), { at: now, by: reviewer_id, action: decision, ...(comment ? { comment } : {}) }];
        decided = item;
        return { save: true, result: "ok" };
    });
    if (decided) await log_announcement(decision === "approved" ? "announcement_approved" : "announcement_changes_requested", decided, reviewer_id, now);
    return result;
}
