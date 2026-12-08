// Applies supabase/migrations/*.sql to the database in DATABASE_URL, in name order, once each.
// Run: npm run db:migrate   (reads .env.local)
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
    console.error("DATABASE_URL is missing. Add it to .env.local (Supabase → Connect → Session pooler).");
    process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
    await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    await sql`alter table schema_migrations enable row level security`;
    const applied = new Set((await sql`select name from schema_migrations`).map((row) => row.name));
    const dir = new URL("../supabase/migrations/", import.meta.url);
    const files = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();

    for (const name of files) {
        if (applied.has(name)) continue;
        const body = await readFile(new URL(name, dir), "utf8");
        await sql.begin(async (tx) => {
            await tx.unsafe(body);
            await tx`insert into schema_migrations (name) values (${name})`;
        });
        console.log(`applied ${name}`);
    }
    console.log(applied.size === files.length ? "Database is up to date." : "Done.");
} finally {
    await sql.end();
}
