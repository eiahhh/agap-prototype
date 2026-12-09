// Account requests from the public Register page, stored in the account_requests table.
// Approving one creates the account, active, with the password the person chose.

import { record_activity } from "@/lib/admin/system_activity";
import { db, to_ms, to_ms_or_undefined, to_timestamp, type db_row } from "@/lib/db/client";
import { find_user_by_email, find_user_by_id, role_labels, type user_role } from "./demo_users";
import { hash_password } from "./passwords";

// Super Admin access is granted internally, so it can't be requested from the public form.
export const requestable_roles = ["cdrrmo", "it_staff"] as const satisfies readonly user_role[];
export type requestable_role = (typeof requestable_roles)[number];

export const requestable_role_options = requestable_roles.map((role) => ({ value: role, label: role_labels[role] }));

export type account_request = {
    id: string;
    full_name: string;
    email: string;
    role: requestable_role;
    employee_id: string;
    status: account_request_status;
    created_at: number;
    reviewed_at?: number;
    reviewed_by?: string; // id of the Super Admin who approved or rejected it
};

export type account_request_status = "pending" | "approved" | "rejected";
export type review_decision = Exclude<account_request_status, "pending">;

const columns = "id, full_name, email, role, employee_id, status, created_at, reviewed_at, reviewed_by";

function from_row(row: db_row): account_request {
    const request: account_request = {
        id: String(row.id),
        full_name: String(row.full_name),
        email: String(row.email),
        role: row.role as requestable_role,
        employee_id: String(row.employee_id),
        status: row.status as account_request_status,
        created_at: to_ms(row.created_at),
    };
    const reviewed_at = to_ms_or_undefined(row.reviewed_at);
    if (reviewed_at !== undefined) request.reviewed_at = reviewed_at;
    if (row.reviewed_by !== null && row.reviewed_by !== undefined) request.reviewed_by = String(row.reviewed_by);
    return request;
}

export function is_requestable_role(value: string): value is requestable_role {
    return (requestable_roles as readonly string[]).includes(value);
}

// Returns false when the email already has an account or a pending request.
// Callers should not reveal that to the visitor, so emails can't be probed.
export async function submit_account_request(input: {
    full_name: string;
    email: string;
    role: requestable_role;
    employee_id: string;
    password: string;
}): Promise<boolean> {
    const email = input.email.trim().toLowerCase();
    // Hash before the duplicate check so both paths take the same time.
    const password_hash = await hash_password(input.password);
    if (await find_user_by_email(email)) return false;
    const [existing] = await db().query("select 1 from account_requests where email = $1 and status = 'pending'", [email]);
    if (existing) return false;

    await db().query(
        "insert into account_requests (full_name, email, role, employee_id, password_hash, created_at) values ($1, $2, $3, $4, $5, $6)",
        [input.full_name, email, input.role, input.employee_id, password_hash, to_timestamp(Date.now())],
    );
    await record_activity({ kind: "account_requested", actor: input.full_name, detail: role_labels[input.role] });
    return true;
}

export async function list_account_requests(): Promise<account_request[]> {
    return (await db().query(`select ${columns} from account_requests order by created_at, id`)).map(from_row);
}

// Oldest first, so requests are reviewed in the order they came in.
export async function list_pending_account_requests(): Promise<account_request[]> {
    return (await db().query(`select ${columns} from account_requests where status = 'pending' order by created_at, id`)).map(from_row);
}

// Newest first, any status, for the dashboard's recent requests list.
export async function list_recent_account_requests(limit: number): Promise<account_request[]> {
    return (await db().query(`select ${columns} from account_requests order by created_at desc limit $1`, [limit])).map(from_row);
}

// Marks a pending request as approved or rejected. Returns false when the id is unknown
// or the request was already reviewed, so a decision can't be changed after the fact.
// Approving creates the account (active) in the same transaction; if the email has been taken
// since the request came in, nothing changes and it returns false.
export async function review_account_request(request_id: string, decision: review_decision, reviewer_id: string): Promise<boolean> {
    if (!/^[0-9a-f-]{36}$/i.test(request_id)) return false;
    const now = Date.now();
    const reviewed = await db().transaction(async (tx) => {
        const [row] = await tx.query(
            `update account_requests set status = $2, reviewed_at = $3, reviewed_by = $4
             where id = $1 and status = 'pending'
             returning ${columns}, password_hash`,
            [request_id, decision, to_timestamp(now), reviewer_id],
        );
        if (!row) return null;
        if (decision === "approved") {
            const [created] = await tx.query(
                `insert into users (id, email, password_hash, name, role, employee_id, status, created_at)
                 values ($1, $2, $3, $4, $5, $6, 'active', $7) on conflict (email) do nothing returning id`,
                [`u_${crypto.randomUUID()}`, row.email, row.password_hash, row.full_name, row.role, row.employee_id, to_timestamp(now)],
            );
            if (!created) throw new email_taken();
        }
        return from_row(row);
    }).catch((error) => {
        if (error instanceof email_taken) return null;
        throw error;
    });
    if (!reviewed) return false;

    await record_activity({
        kind: decision === "approved" ? "account_approved" : "account_rejected",
        actor: (await find_user_by_id(reviewer_id))?.name ?? "Super Admin",
        actor_id: reviewer_id,
        detail: reviewed.full_name,
    });
    return true;
}

class email_taken extends Error {}
