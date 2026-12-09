// Fills an empty database with the demo accounts, default permissions and sample announcements.
// Safe to run again: it only adds what is missing. Run: npm run db:seed   (reads .env.local)
import { db } from "@/lib/db/client";
import { demo_accounts, seed_demo_data } from "@/lib/db/seed";

await seed_demo_data();
const [{ count }] = await db().query<{ count: number }>("select count(*)::int as count from users");
console.log(`Seeded. ${count} accounts in the database. Demo sign-ins: ${demo_accounts.map((account) => account.email).join(", ")}`);
process.exit(0);
