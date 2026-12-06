import { admin_card_class, eyebrow_class } from "@/components/admin/admin_styles";
import { format_pct, service_info, service_status_labels, type monitoring_overview, type service_status } from "@/lib/it/service_checks";

const status_badge: Record<service_status, string> = {
    operational: "bg-agap-100 text-agap-700",
    degraded: "bg-agap-warn-soft text-agap-warn",
    down: "bg-agap-danger-soft text-agap-danger",
};

const latency_text: Record<service_status, string> = {
    operational: "text-agap-ink",
    degraded: "font-semibold text-agap-warn",
    down: "font-semibold text-agap-danger",
};

function format_latency(ms: number | null): string {
    if (ms === null) return "—";
    return ms < 1 ? "<1 ms" : `${Math.round(ms)} ms`;
}

// "Core services" card from the Figma "IT - SYSTEM MONITORING" frame.
export function Service_table({ overview }: { overview: monitoring_overview }) {
    const down = overview.down.length;
    const degraded = overview.degraded.length;

    return (
        <section aria-labelledby="core-services-heading" className={`p-[22px] ${admin_card_class}`}>
            <div className="flex items-center justify-between gap-3">
                <div>
                    <p className={eyebrow_class}>Service status</p>
                    <h2 id="core-services-heading" className="pt-1 text-lg leading-[23.4px] text-agap-ink">
                        Core services
                    </h2>
                </div>
                {(down > 0 || degraded > 0) && (
                    <p className={`rounded-full px-[9px] py-[5px] text-[9px] font-semibold leading-[13.5px] ${status_badge[down > 0 ? "down" : "degraded"]}`}>
                        {[down > 0 && `${down} down`, degraded > 0 && `${degraded} degraded`].filter(Boolean).join(" · ")}
                    </p>
                )}
            </div>

            <div className="overflow-x-auto pt-5">
                <table className="w-full min-w-[480px] text-left">
                    <thead>
                        <tr className="border-b-[0.8px] border-agap-line text-[9px] uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">
                            <th scope="col" className="px-1 py-[13px] font-semibold">Service</th>
                            <th scope="col" className="w-[110px] px-1 py-[13px] font-semibold">Status</th>
                            <th scope="col" className="w-[90px] px-1 py-[13px] font-semibold">Latency</th>
                            <th scope="col" className="w-[70px] px-1 py-[13px] font-semibold">Uptime</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y-[0.8px] divide-agap-line">
                        {overview.services.map((service) => (
                            <tr key={service.id}>
                                <th scope="row" className="px-1 py-[13px] font-normal">
                                    <span className="block text-[11px] font-bold leading-[16.5px] text-agap-ink">{service_info[service.id].name}</span>
                                    <span className="block pt-[3px] text-[9px] leading-[13.5px] text-agap-muted">
                                        {service_info[service.id].description} · {service.note}
                                    </span>
                                </th>
                                <td className="px-1 py-[13px]">
                                    <span className={`rounded-full px-[9px] py-[4px] text-[9px] font-semibold leading-[13.5px] ${status_badge[service.status]}`}>
                                        {service_status_labels[service.status]}
                                    </span>
                                </td>
                                <td className={`px-1 py-[13px] text-[11px] leading-[16.5px] ${latency_text[service.status]}`}>
                                    {format_latency(service.latency_ms)}
                                </td>
                                <td className="px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-muted">{format_pct(service.uptime_pct)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
