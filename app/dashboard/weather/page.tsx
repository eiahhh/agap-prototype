import type { Metadata } from "next";
import { Suspense } from "react";
import { Auto_refresh } from "@/components/cdrrmo/auto_refresh";
import { Weather_unavailable, Weather_widgets } from "@/components/cdrrmo/weather_widgets";
import { Advisory_correlation } from "@/components/weather/advisory_correlation";
import { Hourly_outlook } from "@/components/weather/hourly_outlook";
import { Weather_history_analysis } from "@/components/weather/weather_history_analysis";
import { Station_readings } from "@/components/weather/station_readings";
import { require_permission } from "@/lib/auth/current_user";
import { has_permission } from "@/lib/auth/permissions";
import { list_advisories } from "@/lib/cdrrmo/advisories";
import { correlate_advisories, missed_days, recommend_advisory } from "@/lib/cdrrmo/advisory_correlation";
import { snapshot_risk } from "@/lib/cdrrmo/weather";
import { parse_history_range, summarize_history, with_suspensions } from "@/lib/cdrrmo/weather_analysis";
import { get_live_weather, get_weather_history, lookup_from } from "@/lib/weather/store";
import { request_time } from "@/lib/clock";

export const metadata: Metadata = {
    title: "AGAP | Weather Monitoring",
};

export default function weather_page({ searchParams }: PageProps<"/dashboard/weather">) {
    return (
        <main className="flex-1 px-6 py-10">
            <div className="mx-auto w-full max-w-[1120px]">
                <p className="text-[10px] font-semibold uppercase leading-[15px] tracking-[1px] text-agap-500">
                    Weather monitoring
                </p>
                <h1 className="pt-1.5 text-4xl font-normal leading-[43.2px] tracking-[-1.08px] text-agap-ink">
                    Dasmariñas City weather
                </h1>
                <p className="pt-2 text-xs leading-[18px] text-agap-muted">
                    Live conditions from Open-Meteo across Dasmariñas barangays, point readings, how they line up with class suspension advisories, and past weather.
                </p>

                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading weather…</p>}>
                    <Weather_monitoring search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function Weather_monitoring({
    search_params,
}: {
    search_params: Promise<Record<string, string | string[] | undefined>>;
}) {
    const user = await require_permission("weather.view");
    const range = parse_history_range((await search_params).range);
    // One clock for the whole render, so every section agrees on what "now" is.
    const now = request_time();
    const { live, status } = await get_live_weather(now);
    const advisories = await list_advisories();
    const history = await get_weather_history(30, now);
    const range_days = with_suspensions(history.filter((day) => day.day_start > now - range * 86_400_000), advisories);
    const risk = live ? snapshot_risk(live.snapshot) : null;
    const { recommendation, active } = recommend_advisory(risk, advisories, now);

    return (
        <>
            <Auto_refresh />
            {live ? (
                <>
                    <Weather_widgets snapshot={live.snapshot} stale={live.stale} />

                    <section aria-labelledby="tracking-heading" className="mt-8">
                        <h2 id="tracking-heading" className="text-base font-medium text-agap-ink">
                            Stations &amp; outlook
                        </h2>
                        <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <Station_readings readings={live.stations} />
                            <Hourly_outlook outlook={live.outlook} now={live.snapshot.observed_at} />
                        </div>
                    </section>
                </>
            ) : (
                <Weather_unavailable last_error={status.last_error} />
            )}

            <Advisory_correlation
                risk={risk}
                recommendation={recommendation}
                active_titles={active.map((item) => item.title)}
                correlated={correlate_advisories(advisories, lookup_from(history), now)}
                missed={missed_days(history, advisories, now)}
                can_draft={await has_permission(user.role, "announcements.draft")}
            />

            <Weather_history_analysis range={range} days={range_days} summary={summarize_history(range_days)} />
        </>
    );
}
