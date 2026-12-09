// Portal accounts, stored in the users table. Passwords are only kept as scrypt hashes
// (lib/auth/passwords.ts). No Next.js imports, so proxy.ts can use it.

import { db, to_ms, to_ms_or_undefined, to_timestamp, type db_row, type db_runner } from "@/lib/db/client";
import { decoy_password_hash, hash_password, verify_password } from "./passwords";

export * from "./roles";
import type { demo_user, user_role, user_status } from "./roles";

// An account as a backup saves it, password hash included.
export type stored_user = demo_user & { password_hash: string };

export type user_details = Pick<demo_user, "name" | "email" | "role" | "employee_id">;

const columns = "id, email, name, role, employee_id, status, created_at, last_signed_in_at";

function from_row(row: db_row): demo_user {
    const user: demo_user = {
        id: String(row.id),
        email: String(row.email),
        name: String(row.name),
        role: row.role as user_role,
        employee_id: String(row.employee_id),
        status: row.status as user_status,
        created_at: to_ms(row.created_at),
    };
    const last = to_ms_or_undefined(row.last_signed_in_at);
    if (last !== undefined) user.last_signed_in_at = last;
    return user;
}

function normalize_email(email: string): string {
    return email.trim().toLowerCase();
}

// Oldest account first.
export async function list_users(): Promise<demo_user[]> {
    return (await db().query(`select ${columns} from users order by created_at, id`)).map(from_row);
}

export async function find_user_by_email(email: string): Promise<demo_user | null> {
    const [row] = await db().query(`select ${columns} from users where email = $1`, [normalize_email(email)]);
    return row ? from_row(row) : null;
}

// Deactivated and pending accounts never match, so they can't sign in.
export async function find_user_by_credentials(email: string, password: string): Promise<demo_user | null> {
    const [row] = await db().query(`select ${columns}, password_hash from users where email = $1`, [normalize_email(email)]);
    // Unknown emails still check a password, so they take as long as a wrong password.
    const is_match = await verify_password(password, row ? String(row.password_hash) : await decoy_password_hash());
    return row && is_match && row.status === "active" ? from_row(row) : null;
}

export async function find_user_by_id(user_id: string): Promise<demo_user | null> {
    const [row] = await db().query(`select ${columns} from users where id = $1`, [user_id]);
    return row ? from_row(row) : null;
}

// Many users at once, by id, for lists that show names.
export async function find_users_by_ids(user_ids: readonly string[]): Promise<Map<string, demo_user>> {
    if (user_ids.length === 0) return new Map();
    const rows = await db().query(`select ${columns} from users where id = any($1::text[])`, [[...new Set(user_ids)]]);
    return new Map(rows.map((row) => [String(row.id), from_row(row)]));
}

// Low-level writes. Permission and safety rules (who may do what) live in lib/admin/user_management.ts.

// New accounts start as pending. Returns null when the email already belongs to an account.
export async function add_user(
    details: user_details & { password: string; status?: user_status },
    now = Date.now(),
): Promise<demo_user | null> {
    const password_hash = await hash_password(details.password);
    const [row] = await db().query(
        `insert into users (id, email, password_hash, name, role, employee_id, status, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (email) do nothing
         returning ${columns}`,
        [
            `u_${crypto.randomUUID()}`,
            normalize_email(details.email),
            password_hash,
            details.name,
            details.role,
            details.employee_id,
            details.status ?? "pending",
            to_timestamp(now),
        ],
    );
    return row ? from_row(row) : null;
}

// Returns false when the email belongs to a different account. Updates `user` in place too.
export async function change_user_details(user: demo_user, details: user_details): Promise<boolean> {
    const email = normalize_email(details.email);
    try {
        await db().query("update users set name = $2, email = $3, role = $4, employee_id = $5 where id = $1", [
            user.id,
            details.name,
            email,
            details.role,
            details.employee_id,
        ]);
    } catch (error) {
        if (is_unique_violation(error)) return false;
        throw error;
    }
    Object.assign(user, { ...details, email });
    return true;
}

export async function change_user_status(user: demo_user, status: user_status) {
    await db().query("update users set status = $2 where id = $1", [user.id, status]);
    user.status = status;
}

export async function change_user_password(user: demo_user, password: string) {
    await db().query("update users set password_hash = $2 where id = $1", [user.id, await hash_password(password)]);
}

export async function record_user_sign_in(user: demo_user, at = Date.now()) {
    await db().query("update users set last_signed_in_at = $2 where id = $1", [user.id, to_timestamp(at)]);
    user.last_signed_in_at = at;
}

// For backups (lib/it/backups.ts): every account with its password hash.
export async function list_stored_users(): Promise<stored_user[]> {
    return (await db().query(`select ${columns}, password_hash from users order by created_at, id`)).map((row) => ({
        ...from_row(row),
        password_hash: String(row.password_hash),
    }));
}

// Used by a backup restore: puts the saved accounts back and removes accounts made since.
// Runs inside the restore's transaction.
export async function replace_users(saved: readonly stored_user[], tx: db_runner = db()) {
    const ids = saved.map((user) => user.id);
    await tx.query("delete from users where not (id = any($1::text[]))", [ids]);
    for (const user of saved) {
        await tx.query(
            `insert into users (id, email, password_hash, name, role, employee_id, status, created_at, last_signed_in_at)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             on conflict (id) do update set email = excluded.email, password_hash = excluded.password_hash, name = excluded.name,
                 role = excluded.role, employee_id = excluded.employee_id, status = excluded.status,
                 created_at = excluded.created_at, last_signed_in_at = excluded.last_signed_in_at`,
            [
                user.id,
                user.email,
                user.password_hash,
                user.name,
                user.role,
                user.employee_id,
                user.status,
                to_timestamp(user.created_at),
                to_timestamp(user.last_signed_in_at),
            ],
        );
    }
}

export function is_unique_violation(error: unknown): boolean {
    return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "23505";
}
