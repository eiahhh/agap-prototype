// A real dump of the database: plain SQL with every row of every AGAP table. Postgres writes each
// value as text itself, so it comes back exactly as it was stored. Every row sits on one line
// (line breaks in text are escaped), so the file splits cleanly into tables.
//
// The file can rebuild a database that has the AGAP migrations:  psql "$DATABASE_URL" -f dump.sql
// The app's own restore (restore_from_dump) reads the same file but only puts back the data tables,
// so restoring never rewinds the logs or signs out people whose accounts are still there.

import { db, type db_runner } from "@/lib/db/client";

// Never in a dump: the migration list, and the list of backups (the files themselves are the backups).
const never_dumped = ["schema_migrations", "backups"];

// Put back by a restore. Everything else in the dump (logs, sessions, monitoring, raw weather readings)
// stays as it is now, so a restore can't erase what happened since the backup.
export const restored_tables = [
    "users",
    "role_permissions",
    "account_requests",
    "password_reset_requests",
    "advisories",
    "notifications",
    "notification_reads",
    "notification_preferences",
    "weather_days",
] as const;

const rows_per_insert = 500;
const section_marker = "-- table: ";

export type dump_summary = { tables: number; rows: number };

type table_info = { name: string; columns: string[]; has_identity: boolean; primary_key: string[] };

async function table_infos(runner: db_runner): Promise<table_info[]> {
    const rows = await runner.query<{ name: string; columns: string[]; has_identity: boolean; primary_key: string[] | null; depends_on: string[] | null }>(
        `select c.relname as name,
                array(select a.attname::text from pg_attribute a
                      where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
                      order by a.attnum) as columns,
                exists(select 1 from pg_attribute a where a.attrelid = c.oid and a.attidentity <> '' and not a.attisdropped) as has_identity,
                (select array(select a.attname::text from unnest(i.indkey) with ordinality as k(attnum, n)
                              join pg_attribute a on a.attrelid = c.oid and a.attnum = k.attnum order by k.n)
                 from pg_index i where i.indrelid = c.oid and i.indisprimary) as primary_key,
                array(select distinct f.relname::text from pg_constraint fk join pg_class f on f.oid = fk.confrelid
                      where fk.conrelid = c.oid and fk.contype = 'f' and fk.confrelid <> c.oid) as depends_on
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'public' and c.relkind = 'r' and not (c.relname = any($1::text[]))
         order by c.relname`,
        [never_dumped],
    );

    // Tables a row points to come first, so inserts never refer to something not yet there.
    const by_name = new Map(rows.map((row) => [row.name, row]));
    const ordered: table_info[] = [];
    const placed = new Set<string>();
    const place = (name: string, path: Set<string>) => {
        if (placed.has(name) || path.has(name) || !by_name.has(name)) return;
        path.add(name);
        for (const parent of by_name.get(name)!.depends_on ?? []) place(parent, path);
        const row = by_name.get(name)!;
        ordered.push({ name, columns: row.columns, has_identity: row.has_identity, primary_key: row.primary_key ?? [] });
        placed.add(name);
    };
    for (const row of rows) place(row.name, new Set());
    return ordered;
}

function ident(name: string): string {
    return `"${name.replaceAll('"', '""')}"`;
}

// SQL that turns a column's value into a one-line literal: NULL, or E'...' with backslashes,
// quotes and line breaks escaped. Postgres converts the literal back to the column's type on insert.
function literal(column: string): string {
    const escaped = String.raw`replace(replace(replace(replace(${column}::text, '\', '\\'), '''', ''''''), chr(10), '\n'), chr(13), '\r')`;
    return `(case when ${column} is null then 'NULL' else 'E''' || ${escaped} || '''' end)`;
}

function insert_head(table: table_info): string {
    return `insert into ${ident(table.name)} (${table.columns.map(ident).join(", ")})${table.has_identity ? " overriding system value" : ""} values`;
}

// The whole dump as SQL text.
export async function dump_database(now = Date.now(), runner: db_runner = db()): Promise<{ sql: string } & dump_summary> {
    const tables = await table_infos(runner);
    const sections: string[] = [];
    let total_rows = 0;

    for (const table of tables) {
        const tuple = `'(' || ${table.columns.map((column) => literal(ident(column))).join(` || ', ' || `)} || ')'`;
        const order = (table.primary_key.length ? table.primary_key : table.columns.slice(0, 1)).map(ident).join(", ");
        const rows = await runner.query<{ tuple: string }>(`select ${tuple} as tuple from ${ident(table.name)} order by ${order}`);
        total_rows += rows.length;

        const statements: string[] = [];
        for (let start = 0; start < rows.length; start += rows_per_insert) {
            const chunk = rows.slice(start, start + rows_per_insert).map((row) => row.tuple);
            statements.push(`${insert_head(table)}\n${chunk.join(",\n")};`);
        }
        sections.push(`${section_marker}${table.name} (${rows.length} rows)\n${statements.join("\n")}`);
    }

    const identity_resets = tables
        .filter((table) => table.has_identity && table.primary_key.length === 1)
        .map((table) => {
            const key = ident(table.primary_key[0]);
            return `select setval(pg_get_serial_sequence('${table.name}', '${table.primary_key[0]}'), coalesce(max(${key}), 1), max(${key}) is not null) from ${ident(table.name)};`;
        });

    const sql = [
        "-- AGAP database dump",
        `-- Created ${new Date(now).toISOString()}: ${tables.length} tables, ${total_rows} rows.`,
        '-- Restore into a database with the AGAP migrations applied: psql "$DATABASE_URL" -f this-file.sql',
        "begin;",
        `truncate table ${tables.map((table) => ident(table.name)).join(", ")} restart identity cascade;`,
        "",
        sections.join("\n\n"),
        "",
        "-- Identity counters continue after the restored rows.",
        ...identity_resets,
        "commit;",
        "",
    ].join("\n");

    return { sql, tables: tables.length, rows: total_rows };
}

// Splits a dump into its tables' insert statements. A section runs from its marker line to the next
// blank line; rows are one line each, so a value can never look like a marker or a blank line.
export function dump_sections(sql: string): Map<string, string> {
    const sections = new Map<string, string>();
    let current: { name: string; lines: string[] } | null = null;
    const close = () => {
        if (current) sections.set(current.name, current.lines.join("\n"));
        current = null;
    };
    for (const line of sql.split("\n")) {
        if (line.startsWith(section_marker)) {
            close();
            current = { name: line.slice(section_marker.length).split(" ")[0], lines: [] };
        } else if (line === "") {
            close();
        } else if (current) {
            current.lines.push(line);
        }
    }
    close();
    return sections;
}

export class dump_error extends Error {
    constructor(message: string) {
        super(message);
        this.name = "dump_error";
    }
}

// Puts the data tables back from a dump, inside the caller's transaction.
// Each table is loaded into a temporary copy first, then rows missing from the dump are deleted
// and the rest are inserted or updated, so a row that is unchanged is never removed.
export async function restore_from_dump(sql: string, tx: db_runner): Promise<dump_summary> {
    if (!sql.startsWith("-- AGAP database dump")) throw new dump_error("This file isn't an AGAP database dump");
    const sections = dump_sections(sql);
    const tables = (await table_infos(tx)).filter((table) => (restored_tables as readonly string[]).includes(table.name));
    const missing = tables.filter((table) => !sections.has(table.name)).map((table) => table.name);
    if (missing.length) throw new dump_error(`The dump has no data for ${missing.join(", ")}`);

    // Temporary tables with the same names are found first, so the dump's inserts land in them.
    for (const table of tables) {
        await tx.query(`create temporary table ${ident(table.name)} (like public.${ident(table.name)}) on commit drop`);
    }
    let rows = 0;
    for (const table of tables) {
        const body = sections.get(table.name)!;
        if (body) await tx.query(body);
        const [{ count }] = await tx.query<{ count: number }>(`select count(*)::int as count from pg_temp.${ident(table.name)}`);
        rows += Number(count);
    }

    // Children first when deleting, parents first when inserting.
    for (const table of [...tables].reverse()) {
        const key = table.primary_key.length ? table.primary_key : table.columns;
        const tuple = key.map(ident).join(", ");
        await tx.query(`delete from public.${ident(table.name)} where (${tuple}) not in (select ${tuple} from pg_temp.${ident(table.name)})`);
    }
    for (const table of tables) {
        const columns = table.columns.map(ident).join(", ");
        const others = table.columns.filter((column) => !table.primary_key.includes(column));
        const conflict = table.primary_key.length
            ? `on conflict (${table.primary_key.map(ident).join(", ")}) do ${others.length ? `update set ${others.map((column) => `${ident(column)} = excluded.${ident(column)}`).join(", ")}` : "nothing"}`
            : "";
        await tx.query(
            `insert into public.${ident(table.name)} (${columns})${table.has_identity ? " overriding system value" : ""}
             select ${columns} from pg_temp.${ident(table.name)} ${conflict}`,
        );
    }
    return { tables: tables.length, rows };
}
