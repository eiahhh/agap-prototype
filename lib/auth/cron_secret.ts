// The check for routes Vercel's scheduler calls (vercel.json → schedules). They are public URLs,
// so they only run for a request carrying the project's CRON_SECRET as a bearer token.

import { timingSafeEqual } from "node:crypto";

export function has_cron_secret(request: Request): boolean {
    const secret = process.env.CRON_SECRET;
    const header = request.headers.get("authorization");
    if (!secret || secret.length < 16 || !header) return false;
    const expected = Buffer.from(`Bearer ${secret}`);
    const given = Buffer.from(header);
    return given.length === expected.length && timingSafeEqual(given, expected);
}

export function unauthorized(): Response {
    return new Response("Unauthorized", { status: 401 });
}
