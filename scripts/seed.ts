// Fills an empty database with the demo accounts, default permissions and the weather history.
// Safe to run again: it only adds what is missing. Run: npm run db:seed   (reads .env.local)
// Sample announcements and notifications are left out, so a real database stays real. For a local
// demo, add them with: npm run db:seed -- --samples
import { db } from "@/lib/db/client";
import { demo_accounts, seed_demo_data } from "@/lib/db/seed";

const samples = process.argv.includes("--samples");
await seed_demo_data(Date.now(), { samples });
const [{ count }] = await db().query<{ count: number }>("select count(*)::int as count from users");
console.log(`Seeded. ${count} accounts in the database. Demo sign-ins: ${demo_accounts.map((account) => account.email).join(", ")}.${samples ? " Sample announcements added." : ""}`);
process.exit(0);
