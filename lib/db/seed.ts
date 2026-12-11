// Demo data for a fresh database: the four demo accounts, the default role permissions and
// sample announcements and notifications, plus a first weather fetch. Run once with `npm run db:seed`; tests seed before each test.

import { hash_password } from "@/lib/auth/passwords";
import { default_permissions } from "@/lib/auth/permissions";
import { user_roles, type user_role } from "@/lib/auth/demo_users";
import { seed_advisories } from "@/lib/cdrrmo/advisories";
import { seed_notifications } from "@/lib/cdrrmo/notifications";
import { default_maintenance_message } from "@/lib/it/maintenance";
import { refresh_weather } from "@/lib/weather/store";
import { db, to_timestamp } from "./client";

const seed_created_at = Date.UTC(2026, 0, 5, 0, 0);

export const demo_accounts: { id: string; email: string; password: string; name: string; role: user_role; employee_id: string }[] = [
    { id: "u_cdrrmo", email: "cdrrmo@cdrrmo.gov.ph", password: "Cdrrmo@2026", name: "CDRRMO Officer", role: "cdrrmo", employee_id: "CDRRMO-0001" },
    // A second CDRRMO account, so notices can be reviewed by someone other than their author.
    { id: "u_cdrrmo_head", email: "head@cdrrmo.gov.ph", password: "Head@2026", name: "CDRRMO Head", role: "cdrrmo", employee_id: "CDRRMO-0002" },
    { id: "u_admin", email: "admin@cdrrmo.gov.ph", password: "Admin@2026", name: "System Administrator", role: "super_admin", employee_id: "CDRRMO-0003" },
    { id: "u_it", email: "it@cdrrmo.gov.ph", password: "ItStaff@2026", name: "IT Staff", role: "it_staff", employee_id: "CDRRMO-0004" },
];

// Hashing is slow on purpose, so each demo password is hashed once per process.
const demo_hashes = new Map<string, Promise<string>>();
function demo_hash(password: string): Promise<string> {
    if (!demo_hashes.has(password)) demo_hashes.set(password, hash_password(password));
    return demo_hashes.get(password)!;
}

export async function seed_users() {
    for (const [index, account] of demo_accounts.entries()) {
        await db().query(
            `insert into users (id, email, password_hash, name, role, employee_id, status, created_at)
             values ($1, $2, $3, $4, $5, $6, 'active', $7) on conflict do nothing`,
            // A millisecond apart, so they list in this order.
            [account.id, account.email, await demo_hash(account.password), account.name, account.role, account.employee_id, to_timestamp(seed_created_at + index)],
        );
    }
}

export async function seed_permissions() {
    for (const role of user_roles) {
        for (const permission of default_permissions[role]) {
            await db().query("insert into role_permissions (role, permission) values ($1, $2) on conflict do nothing", [role, permission]);
        }
    }
}

export async function seed_maintenance() {
    await db().query("insert into maintenance (id, is_on, message) values (1, false, $1) on conflict do nothing", [default_maintenance_message]);
}

// Fills an empty database: accounts, permissions, maintenance settings and the weather history.
// Sample announcements and notifications are added only with { samples: true } (tests, local demos),
// and only into a database that has none.
export async function seed_demo_data(now = Date.now(), options: { samples?: boolean } = {}) {
    await seed_users();
    await seed_permissions();
    await seed_maintenance();
    // Fetch the weather first: the sample past suspensions follow the recorded high-risk days.
    await refresh_weather(now);
    if (!options.samples) return;
    const [{ count: advisory_count }] = await db().query<{ count: number }>("select count(*)::int as count from advisories");
    if (advisory_count === 0) await seed_advisories(now);
    const [{ count: notification_count }] = await db().query<{ count: number }>("select count(*)::int as count from notifications");
    if (notification_count === 0) await seed_notifications(now);
}
