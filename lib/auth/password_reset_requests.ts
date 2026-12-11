// "Forgot password" requests, stored in the password_reset_requests table. A request waits until
// an administrator resets the password (or the person resets it from an emailed link).

import { record_activity } from "@/lib/admin/system_activity";
import { db, to_ms, to_timestamp } from "@/lib/db/client";

export type password_reset_request = {
    id: string;
    email: string;
    employee_id: string;
    status: "pending";
    created_at: number;
};

// Returns false when this email already has a pending request.
// Callers should not reveal that to the visitor, so emails can't be probed.
export async function submit_password_reset_request(input: { email: string; employee_id: string }, ip?: string): Promise<boolean> {
    const email = input.email.trim().toLowerCase();
    const [existing] = await db().query("select 1 from password_reset_requests where email = $1", [email]);
    if (existing) return false;

    await db().query("insert into password_reset_requests (email, employee_id, created_at) values ($1, $2, $3)", [
        email,
        input.employee_id.trim().toUpperCase(),
        to_timestamp(Date.now()),
    ]);
    await record_activity({ kind: "password_reset_requested", actor: email, ip });
    return true;
}

export async function list_password_reset_requests(): Promise<password_reset_request[]> {
    const rows = await db().query("select id, email, employee_id, created_at from password_reset_requests order by created_at, id");
    return rows.map((row) => ({
        id: String(row.id),
        email: String(row.email),
        employee_id: String(row.employee_id),
        status: "pending",
        created_at: to_ms(row.created_at),
    }));
}

// Called once the password has been reset, so the request no longer counts as waiting.
export async function resolve_password_reset_requests(email: string) {
    await db().query("delete from password_reset_requests where email = $1", [email.trim().toLowerCase()]);
}
