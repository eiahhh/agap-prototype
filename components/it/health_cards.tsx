import { format_time_ago } from "@/components/cdrrmo/inbox_notifications";
import { format_duration, slow_response_ms, type health_status, type system_health } from "@/lib/it/system_health";

const time_format = new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
});

// Uptime, server errors and response time for IT Staff, measured by this server since it started.
export function Health_cards({ health }: { health: system_health }) {
    const { uptime, errors, response_time } = health;

    return (
        <section aria-labelledby="health-heading" className="mt-8">
            <h2 id="health-heading" className="text-base font-medium text-agap-ink">
                System health
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Health_card
                    label="Uptime"
                    value={format_duration(uptime.uptime_ms)}
                    hint={`Running since ${time_format.format(uptime.started_at)}`}
                    status="ok"
                />
                <Health_card
                    label="Server errors"
                    value={String(errors.last_24h)}
                    hint={
                        errors.latest
                            ? `Last: ${errors.latest.path} · ${format_time_ago(errors.latest.at, health.now)}`
                            : "None in the last 24 hours"
                    }
                    status={errors.status}
                    status_label={errors.last_hour > 0 ? `${errors.last_hour} in the last hour` : undefined}
                />
                <Health_card
                    label="Response time"
                    value={response_time.average_ms === null ? "—" : `${response_time.average_ms} ms`}
                    hint={
                        response_time.p95_ms === null
                            ? "No page loads in the last hour"
                            : `p95 ${response_time.p95_ms} ms · ${response_time.samples} page loads in the last hour`
                    }
                    status={response_time.status}
                    status_label={response_time.status === "attention" ? `Slower than ${slow_response_ms} ms` : undefined}
                />
            </dl>
        </section>
    );
}

function Health_card({
    label,
    value,
    hint,
    status,
    status_label,
}: {
    label: string;
    value: string;
    hint: string;
    status: health_status;
    status_label?: string;
}) {
    const needs_attention = status === "attention";
    return (
        <div
            className={`flex flex-col rounded-[10px] border-[0.8px] bg-agap-field p-5 ${
                needs_attention ? "border-agap-danger" : "border-agap-line"
            }`}
        >
            <dt className="flex items-center justify-between gap-2 text-[11px] leading-[16.5px] text-agap-muted">
                {label}
                <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${
                        needs_attention ? "text-agap-danger" : "text-agap-700"
                    }`}
                >
                    <span aria-hidden className={`size-2 rounded-full ${needs_attention ? "bg-agap-danger" : "bg-agap-500"}`} />
                    {needs_attention ? "Needs attention" : "Healthy"}
                </span>
            </dt>
            <dd className="mt-1 text-2xl font-medium text-agap-ink">{value}</dd>
            <dd className="mt-1 text-[11px] leading-[16.5px] text-agap-muted">{hint}</dd>
            {status_label && <dd className="mt-1 text-[11px] font-semibold leading-[16.5px] text-agap-danger">{status_label}</dd>}
        </div>
    );
}
