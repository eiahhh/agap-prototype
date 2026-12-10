import { format_time_ago } from "@/components/cdrrmo/inbox_notifications";
import { admin_card_class } from "@/components/admin/admin_styles";
import type { it_overview } from "@/lib/it/overview";
import { format_duration, slow_response_ms } from "@/lib/it/system_health";

const time_format = new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
});

// The four headline numbers from the Figma "IT - DASHBOARD" frame, filled with what this server measures:
// uptime (since the last outage), response time, server errors and failed sign-ins.
export function Health_cards({ overview }: { overview: it_overview }) {
    const { now, uptime, errors, response_time } = overview.health;
    const failed = overview.security.failed_sign_ins;

    return (
        <section aria-labelledby="health-heading" className="pt-6">
            <h2 id="health-heading" className="sr-only">
                Health summary
            </h2>
            <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <Health_card
                    label="Uptime"
                    value={format_duration(uptime.uptime_ms)}
                    hint={uptime.started_at === null ? "No health checks yet" : `No outage since ${time_format.format(uptime.started_at)}`}
                />
                <Health_card
                    label="Response time"
                    value={response_time.average_ms === null ? "—" : `${response_time.average_ms} ms`}
                    hint={
                        response_time.p95_ms === null
                            ? "No page loads in the last hour"
                            : `p95 ${response_time.p95_ms} ms · ${response_time.samples} page loads in the last hour`
                    }
                    alert={response_time.status === "attention" ? `Slower than ${slow_response_ms} ms` : undefined}
                />
                <Health_card
                    label="Server errors"
                    value={String(errors.last_24h)}
                    hint={
                        errors.latest
                            ? `Last: ${errors.latest.path} · ${format_time_ago(errors.latest.at, now)}`
                            : "None in the last 24 hours"
                    }
                    alert={errors.last_hour > 0 ? `${errors.last_hour} in the last hour` : undefined}
                />
                <Health_card
                    label="Failed sign-ins"
                    value={String(failed.total)}
                    hint={failed.total === 0 ? "No failed sign-ins in the last 24 hours" : "In the last 24 hours"}
                />
            </dl>
        </section>
    );
}

function Health_card({ label, value, hint, alert }: { label: string; value: string; hint: string; alert?: string }) {
    return (
        <div className={`flex flex-col p-[18px] ${admin_card_class} ${alert ? "!border-agap-danger" : ""}`}>
            <dt className="text-[9px] leading-[13.5px] text-agap-muted">{label}</dt>
            <dd className="py-[3px] text-[26px] font-bold leading-[39px] text-agap-ink">{value}</dd>
            <dd className="text-[8px] leading-[12px] text-agap-500">{hint}</dd>
            {alert && <dd className="pt-1 text-[8px] font-semibold leading-[12px] text-agap-danger">{alert}</dd>}
        </div>
    );
}
