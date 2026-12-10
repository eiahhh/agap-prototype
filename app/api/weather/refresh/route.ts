// Keeps the weather fresh when nobody has a page open. Vercel's scheduler calls it every 15 minutes
// (vercel.json → schedules); with the Hobby plan's up-to-15-minute delay, readings are never more
// than 30 minutes apart, which is the paper's Data Freshness requirement. Pages still refresh the
// weather themselves when the last fetch is over 10 minutes old.

import { has_cron_secret, unauthorized } from "@/lib/auth/cron_secret";
import { refresh_weather } from "@/lib/weather/store";

export async function GET(request: Request) {
    if (!has_cron_secret(request)) return unauthorized();
    const result = await refresh_weather();
    // A failed fetch answers 502, so it shows as failed in the schedule's history. The failure is
    // also saved, so System Monitoring shows the weather service as degraded.
    return Response.json({ status: result }, { status: result === "failed" ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}
