// Locks an email out of signing in after too many failed attempts in a short time. The Figma
// Security Logs frame locked on the third attempt; raised to 30 so typos don't lock people out. An administrator's password reset lifts the lock
// straight away; otherwise it lifts on its own after lockout_duration_ms.

import { db, to_ms, to_timestamp, type db_runner } from "@/lib/db/client";

const minute = 60_000;

export const lockout_attempts = 30;
export const lockout_window_ms = 15 * minute;
export const lockout_duration_ms = 15 * minute;

// One row per email with recent failures or a lock, in the lockouts table.
type lockout_record = { failures: number[]; locked_until: number | null };

function key(email: string): string {
    return email.trim().toLowerCase();
}

async function read(email: string, runner: db_runner = db()): Promise<lockout_record | null> {
    const [row] = await runner.query<{ failures: unknown[]; locked_until: unknown }>(
        "select failures, locked_until from lockouts where email = $1",
        [key(email)],
    );
    if (!row) return null;
    return { failures: (row.failures ?? []).map(to_ms), locked_until: row.locked_until === null ? null : to_ms(row.locked_until) };
}

async function write(email: string, record: lockout_record, runner: db_runner = db()) {
    await runner.query(
        `insert into lockouts (email, failures, locked_until) values ($1, $2::timestamptz[], $3)
         on conflict (email) do update set failures = excluded.failures, locked_until = excluded.locked_until`,
        [key(email), record.failures.map((at) => to_timestamp(at)), to_timestamp(record.locked_until)],
    );
}

// When the lock ends, or null if the email may try to sign in.
export async function locked_until(email: string, now = Date.now()): Promise<number | null> {
    const until = (await read(email))?.locked_until;
    return until && until > now ? until : null;
}

// Counts a failed attempt. Returns true when this attempt starts a lockout.
// Row-locked, so two attempts at the same moment can't both be counted as the first.
export async function record_failed_attempt(email: string, now = Date.now()): Promise<boolean> {
    return db().transaction(async (tx) => {
        await tx.query("insert into lockouts (email) values ($1) on conflict do nothing", [key(email)]);
        await tx.query("select 1 from lockouts where email = $1 for update", [key(email)]);
        const record = (await read(email, tx)) ?? { failures: [], locked_until: null };
        record.failures = [...record.failures.filter((at) => now - at < lockout_window_ms), now];
        if (record.failures.length < lockout_attempts) {
            await write(email, record, tx);
            return false;
        }
        await write(email, { failures: [], locked_until: now + lockout_duration_ms }, tx);
        return true;
    });
}

// A lock set by IT Staff (or a denied unlock request). It stays until someone unlocks it.
export async function lock_email(email: string) {
    await write(email, { failures: [], locked_until: Number.POSITIVE_INFINITY });
}

export async function is_locked_until_unlocked(email: string): Promise<boolean> {
    return (await read(email))?.locked_until === Number.POSITIVE_INFINITY;
}

export async function clear_failed_attempts(email: string) {
    await db().query("delete from lockouts where email = $1", [key(email)]);
}

// Emails locked right now, for the Security Logs cards.
export async function count_locked_accounts(now = Date.now()): Promise<number> {
    const [row] = await db().query<{ count: number }>("select count(*)::int as count from lockouts where locked_until > $1", [to_timestamp(now)]);
    return row.count;
}
