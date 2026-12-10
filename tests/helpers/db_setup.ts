// Loaded before every test file (vitest.config.mts → setupFiles): each file gets its own in-process
// Postgres with the real migrations, and every test starts from a freshly seeded database.
// Weather comes from a fake Open-Meteo (weather_fixture.ts) and backup files go to memory,
// so tests never touch the network or the disk.

import { afterAll, beforeAll, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { seed_demo_data } from "@/lib/db/seed";
import { memory_backup_storage, use_backup_storage } from "@/lib/it/backup_storage";
import { use_weather_source } from "@/lib/weather/store";
import { create_test_db, reset_test_db } from "./test_db";
import { fixture_source } from "./weather_fixture";

let pg: PGlite;

beforeAll(async () => {
    ({ pg } = await create_test_db());
});

beforeEach(async () => {
    await reset_test_db(pg);
    use_weather_source(fixture_source);
    // Backup files go to memory, never to Vercel Blob or the .backups folder.
    use_backup_storage(memory_backup_storage());
    await seed_demo_data(Date.now(), { samples: true });
});

afterAll(async () => {
    await pg.close();
});

// Some tests need the database handle itself (to restart the app on the same data, for example).
export function test_pg(): PGlite {
    return pg;
}
