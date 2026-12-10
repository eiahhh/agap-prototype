import type { Metadata } from "next";
import { Suspense } from "react";
import { eyebrow_class, page_subtitle_class, page_title_class } from "@/components/admin/admin_styles";
import { Auto_refresh } from "@/components/cdrrmo/auto_refresh";
import { Health_check_button } from "@/components/it/health_check_button";
import { Monitoring_charts } from "@/components/it/monitoring_charts";
import { Monitoring_stats } from "@/components/it/monitoring_stats";
import { Degraded_notes, Down_banner } from "@/components/it/service_alerts";
import { Service_table } from "@/components/it/service_table";
import { require_permission } from "@/lib/auth/current_user";
import { get_monitoring_overview } from "@/lib/it/service_checks";
import { get_hourly_trend } from "@/lib/it/system_health";

export const metadata: Metadata = {
    title: "AGAP | System Monitoring",
};

// Matches the Figma "IT - SYSTEM MONITORING" frame.
export default function monitoring_page() {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className={eyebrow_class}>Technical operations</p>
                        <h1 className={page_title_class}>System monitoring</h1>
                        <p className={page_subtitle_class}>Live status of every service AGAP depends on.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <p className="text-[9px] leading-[13.5px] text-agap-muted">Refreshes every minute</p>
                        <Health_check_button />
                    </div>
                </div>

                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Checking services…</p>}>
                    <Monitoring />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session and runs the checks, so it streams in behind the Suspense boundary.
async function Monitoring() {
    await require_permission("system.health");
    const overview = await get_monitoring_overview();
    const trend = await get_hourly_trend(overview.checked_at);

    return (
        <>
            <Auto_refresh interval_ms={60_000} />
            <Down_banner overview={overview} />
            <Monitoring_stats overview={overview} />
            <div className="grid grid-cols-1 items-start gap-5 pt-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <Service_table overview={overview} />
                <div className="grid grid-cols-1 gap-5">
                    <Monitoring_charts trend={trend} />
                    <Degraded_notes overview={overview} />
                </div>
            </div>
        </>
    );
}
