// Locks an email out of signing in after too many failed attempts in a short time. The Figma
// Security Logs frame locks on the third attempt. An administrator's password reset lifts the lock
// straight away; otherwise it lifts on its own after lockout_duration_ms.

const minute = 60_000;

export const lockout_attempts = 3;
export const lockout_window_ms = 15 * minute;
export const lockout_duration_ms = 15 * minute;

type lockout_record = { failures: number[]; locked_until?: number };

// On globalThis so every copy of this module (proxy, pages, actions) shares one record.
const global_store = globalThis as typeof globalThis & { __agap_lockouts?: Map<string, lockout_record> };

function records(): Map<string, lockout_record> {
    global_store.__agap_lockouts ??= new Map();
    return global_store.__agap_lockouts;
}

function key(email: string): string {
    return email.trim().toLowerCase();
}

// When the lock ends, or null if the email may try to sign in.
export function locked_until(email: string, now = Date.now()): number | null {
    const until = records().get(key(email))?.locked_until;
    return until && until > now ? until : null;
}

// Counts a failed attempt. Returns true when this attempt starts a lockout.
export function record_failed_attempt(email: string, now = Date.now()): boolean {
    const record = records().get(key(email)) ?? { failures: [] };
    record.failures = [...record.failures.filter((at) => now - at < lockout_window_ms), now];
    records().set(key(email), record);
    if (record.failures.length < lockout_attempts) return false;
    record.failures = [];
    record.locked_until = now + lockout_duration_ms;
    return true;
}

// A lock set by IT Staff (or a denied unlock request). It stays until someone unlocks it.
export function lock_email(email: string) {
    const record = records().get(key(email)) ?? { failures: [] };
    record.failures = [];
    record.locked_until = Number.POSITIVE_INFINITY;
    records().set(key(email), record);
}

export function is_locked_until_unlocked(email: string): boolean {
    return records().get(key(email))?.locked_until === Number.POSITIVE_INFINITY;
}

export function clear_failed_attempts(email: string) {
    records().delete(key(email));
}

// Emails locked right now, for the Security Logs cards.
export function count_locked_accounts(now = Date.now()): number {
    let count = 0;
    for (const record of records().values()) if (record.locked_until && record.locked_until > now) count += 1;
    return count;
}

// Test helper.
export function reset_lockouts() {
    global_store.__agap_lockouts = undefined;
}
