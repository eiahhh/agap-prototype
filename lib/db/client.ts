// The one way the app talks to Postgres (Supabase). Every store in lib/ goes through db().
//
// In the app it connects with DATABASE_URL using the `postgres` driver. Tests swap in an
// in-process Postgres (PGlite, see tests/helpers/test_db.ts) through use_db(), so they run real SQL
// without touching the Supabase project.

import postgres from "postgres";

export type db_row = Record<string, unknown>;

export type db_client = {
    query<T extends db_row = db_row>(text: string, params?: readonly unknown[]): Promise<T[]>;
    // Runs fn in one transaction: everything inside commits together or not at all.
    transaction<R>(fn: (tx: db_runner) => Promise<R>): Promise<R>;
};

// What a transaction hands its callback: queries only.
export type db_runner = Omit<db_client, "transaction">;

// On globalThis so the proxy, pages and route handlers (separate module copies) share one pool.
const global_store = globalThis as typeof globalThis & { __agap_db?: db_client };

function connect(): db_client {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is missing. Add it to .env.local (Supabase → Connect → Transaction pooler, port 6543).");
    // Use Supabase's transaction pooler (port 6543): it returns a connection after every transaction, so many
    // serverless instances can share it. The session pooler (5432) holds one per client and caps at 15, which
    // ran out under load (EMAXCONNSESSION). prepare: false is required in transaction mode.
    // Each instance keeps a few connections open between clicks, so pages don't reconnect every time.
    const sql = postgres(url, {
        prepare: false,
        max: 10,
        idle_timeout: 30,
        connect_timeout: 10,
        onnotice: () => {},
        types: {
            // The stores pass JSON columns as text they already stringified (PGlite takes text too).
            // The driver's default would stringify that text again and save a quoted string instead of an object.
            json: { to: 114, from: [114, 3802], serialize: (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value)), parse: (text: string) => JSON.parse(text) },
        },
    });
    const run = async <T extends db_row>(runner: postgres.Sql | postgres.TransactionSql, text: string, params: readonly unknown[] = []) =>
        (await runner.unsafe(text, params as postgres.ParameterOrJSON<never>[])) as unknown as T[];
    return {
        query: (text, params) => run(sql, text, params),
        transaction: (fn) => sql.begin((tx) => fn({ query: (text, params) => run(tx, text, params) })) as never,
    };
}

export function db(): db_client {
    global_store.__agap_db ??= connect();
    return global_store.__agap_db;
}

// Tests only: point every store at another database.
export function use_db(client: db_client) {
    global_store.__agap_db = client;
}

// Postgres returns timestamptz as Date (and 'infinity' as Infinity); the app works in epoch ms.
export function to_ms(value: unknown): number {
    if (value instanceof Date) return value.getTime();
    if (typeof value === "number") return value;
    if (value === "infinity" || value === Infinity) return Infinity;
    return new Date(String(value)).getTime();
}

export function to_ms_or_undefined(value: unknown): number | undefined {
    return value === null || value === undefined ? undefined : to_ms(value);
}

// Epoch ms → a value Postgres accepts for timestamptz, including "locked until unlocked".
export function to_timestamp(ms: number | null | undefined): string | null {
    if (ms === null || ms === undefined) return null;
    return ms === Infinity ? "infinity" : new Date(ms).toISOString();
}
