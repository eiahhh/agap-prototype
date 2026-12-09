// Loaded before every test file (vitest.config.mts → setupFiles): each file gets its own in-process
// Postgres with the real migrations, and every test starts from a freshly seeded database.

import { afterAll, beforeAll, beforeEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { seed_demo_data } from "@/lib/db/seed";
import { create_test_db, reset_test_db } from "./test_db";

let pg: PGlite;

beforeAll(async () => {
    ({ pg } = await create_test_db());
});

beforeEach(async () => {
    await reset_test_db(pg);
    await seed_demo_data();
});

afterAll(async () => {
    await pg.close();
});

// Some tests need the database handle itself (to restart the app on the same data, for example).
export function test_pg(): PGlite {
    return pg;
}
