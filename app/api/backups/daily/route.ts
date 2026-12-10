// The daily backup. Vercel's scheduler calls it at 2:00 AM Manila time (vercel.json → schedules).

import { has_cron_secret, unauthorized } from "@/lib/auth/cron_secret";
import { run_scheduled_backup } from "@/lib/it/maintenance_tasks";

export async function GET(request: Request) {
    if (!has_cron_secret(request)) return unauthorized();
    const result = await run_scheduled_backup();
    // A failed run answers 500, so it shows as failed in the schedule's history too.
    return Response.json(result, { status: result.status === "failed" ? 500 : 200, headers: { "Cache-Control": "no-store" } });
}
