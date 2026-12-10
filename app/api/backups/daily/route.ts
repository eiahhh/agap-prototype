// The daily backup. Vercel's scheduler calls it at 2:00 AM Manila time (vercel.json → schedules).
// It is a public URL, so it only runs for a request carrying the project's CRON_SECRET.

import { timingSafeEqual } from "node:crypto";
import { run_scheduled_backup } from "@/lib/it/maintenance_tasks";

export const dynamic = "force-dynamic";

function authorized(header: string | null): boolean {
    const secret = process.env.CRON_SECRET;
    if (!secret || secret.length < 16 || !header) return false;
    const expected = Buffer.from(`Bearer ${secret}`);
    const given = Buffer.from(header);
    return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
    if (!authorized(request.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
    const result = await run_scheduled_backup();
    // A failed run answers 500, so it shows as failed in the schedule's history too.
    return Response.json(result, { status: result.status === "failed" ? 500 : 200, headers: { "Cache-Control": "no-store" } });
}
