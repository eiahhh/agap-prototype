import { service_info, type monitoring_overview } from "@/lib/it/service_checks";

const clock_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

// Red banner across the top of System Monitoring while any service is down.
export function Down_banner({ overview }: { overview: monitoring_overview }) {
    if (overview.down.length === 0) return null;

    const names = overview.down.map((check) => service_info[check.id].name);
    return (
        <div role="alert" className="mt-6 flex gap-3 rounded-[10px] border-[0.8px] border-agap-danger/40 bg-agap-danger-soft p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size icon from the Figma frame */}
            <img src="/it/icon_warning.svg" alt="" width={18} height={18} className="mt-px shrink-0" />
            <div className="min-w-0">
                <p className="text-[11px] font-bold leading-[16.5px] text-agap-danger">
                    {names.length === 1 ? `${names[0]} is down` : `${names.length} services are down: ${names.join(", ")}`}
                </p>
                <ul className="pt-1 text-[9px] leading-[14.4px] text-agap-muted">
                    {overview.down.map((check) => (
                        <li key={check.id}>
                            {service_info[check.id].name}: {check.note}
                        </li>
                    ))}
                </ul>
                <p className="pt-1 text-[9px] leading-[14.4px] text-agap-muted">
                    Checked at {clock_format.format(overview.checked_at)}. This banner clears once the next check passes.
                </p>
            </div>
        </div>
    );
}

// The note card under the charts in the Figma frame: one per degraded service.
export function Degraded_notes({ overview }: { overview: monitoring_overview }) {
    return overview.degraded.map((check) => (
        <div key={check.id} className="flex gap-3 rounded-[10px] bg-agap-50 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size icon from the Figma frame */}
            <img src="/it/icon_warning.svg" alt="" width={18} height={18} className="shrink-0" />
            <div className="min-w-0">
                <p className="text-[11px] font-bold leading-[16.5px] text-agap-700">{service_info[check.id].name} is degraded</p>
                <p className="pt-1 text-[9px] leading-[14.4px] text-agap-muted">
                    {check.note}. Check the activity log for related events.
                </p>
            </div>
        </div>
    ));
}
