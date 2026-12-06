import { admin_card_class } from "@/components/admin/admin_styles";
import { format_pct, type monitoring_overview } from "@/lib/it/service_checks";

const clock_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

// Stat row from the Figma "IT - SYSTEM MONITORING" frame.
export function Monitoring_stats({ overview }: { overview: monitoring_overview }) {
    return (
        <section aria-labelledby="monitoring-stats-heading" className="pt-6">
            <h2 id="monitoring-stats-heading" className="sr-only">
                Monitoring summary
            </h2>
            <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Availability" value={format_pct(overview.availability_pct)} hint="Since the server started · target 99.9%" />
                <Stat
                    label="Services healthy"
                    value={`${overview.healthy}/${overview.services.length}`}
                    hint={`Last check ${clock_format.format(overview.checked_at)}`}
                />
                <Stat
                    label="Avg response"
                    value={overview.average_latency_ms === null ? "—" : `${overview.average_latency_ms} ms`}
                    hint="Across services"
                />
                <Stat
                    label="Open warnings"
                    value={String(overview.warnings)}
                    hint={overview.warnings > 0 ? "Needs attention" : "Nothing to look at"}
                    is_alert={overview.warnings > 0}
                />
            </dl>
        </section>
    );
}

function Stat({ label, value, hint, is_alert = false }: { label: string; value: string; hint: string; is_alert?: boolean }) {
    return (
        <div className={`flex flex-col p-[18px] ${admin_card_class}`}>
            <dt className="text-[9px] leading-[13.5px] text-agap-muted">{label}</dt>
            <dd className="py-[3px] text-[26px] font-bold leading-[39px] text-agap-ink">{value}</dd>
            <dd className={`text-[8px] leading-[12px] ${is_alert ? "font-semibold text-agap-warn" : "text-agap-500"}`}>{hint}</dd>
        </div>
    );
}
