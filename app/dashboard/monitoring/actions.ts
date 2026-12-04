"use server";

import { refresh } from "next/cache";
import { require_permission } from "@/lib/auth/current_user";

// "Run health check": re-renders the page, which runs every service check again.
export async function run_health_check() {
    await require_permission("system.health");
    refresh();
}
