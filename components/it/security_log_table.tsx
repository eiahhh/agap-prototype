import { format_log_time } from "@/components/it/user_log_table";
import { security_severity_labels, type security_log_entry, type security_severity } from "@/lib/it/security_logs";

// Badge colours from the Figma "IT - SECURITY LOGS" frame.
const badge_class: Record<security_severity, string> = {
    critical: "bg-agap-danger-soft text-agap-danger",
    warning: "bg-agap-warn-soft text-agap-warn",
    info: "bg-[#e9f5f8] text-[#2c6e81]",
    success: "bg-agap-100 text-agap-700",
};

function repeated_label({ account, ip }: security_log_entry["repeated_by"]): string | null {
    if (account && ip) return "Repeated · same account and IP";
    if (account) return "Repeated · same account";
    if (ip) return "Repeated · same IP";
    return null;
}

// Event table from the Figma frame: event, account, IP address, result and time.
// Runs of failed sign-ins are tinted and labelled, so they stand out from one-off typos.
export function Security_log_table({ entries, now }: { entries: security_log_entry[]; now: number }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed text-left">
                <colgroup>
                    <col className="w-[27%]" />
                    <col className="w-[30%]" />
                    <col className="w-[13%]" />
                    <col className="w-[13%]" />
                    <col className="w-[17%]" />
                </colgroup>
                <thead>
                    <tr className="border-b-[0.8px] border-agap-line text-[9px] uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">
                        <th scope="col" className="px-1 py-[13px] font-semibold">Event</th>
                        <th scope="col" className="px-1 py-[13px] font-semibold">Account</th>
                        <th scope="col" className="px-1 py-[13px] font-semibold">IP address</th>
                        <th scope="col" className="px-1 py-[13px] font-semibold">Result</th>
                        <th scope="col" className="px-1 py-[13px] font-semibold">Time</th>
                    </tr>
                </thead>
                <tbody className="divide-y-[0.8px] divide-agap-line">
                    {entries.map((entry) => {
                        const repeated = repeated_label(entry.repeated_by);
                        return (
                            <tr key={entry.id} className={repeated ? "bg-agap-warn-soft/45" : undefined}>
                                <td className="px-1 py-[13px]">
                                    <div className="flex items-center gap-2">
                                        <span className={`shrink-0 rounded-full px-[9px] py-[5px] text-[9px] font-semibold leading-[13.5px] ${badge_class[entry.severity]}`}>
                                            {security_severity_labels[entry.severity]}
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block truncate text-[11px] font-bold leading-[16.5px] text-agap-ink">{entry.event}</span>
                                            {repeated && <span className="block text-[9px] font-semibold leading-[13.5px] text-agap-warn">{repeated}</span>}
                                        </span>
                                    </div>
                                </td>
                                <td className="truncate px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-muted" title={entry.account}>
                                    {entry.account}
                                </td>
                                <td className="whitespace-nowrap px-1 py-[13px] font-mono text-[10px] leading-[15px] text-agap-ink">{entry.ip}</td>
                                <td className="px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-ink">{entry.result}</td>
                                <td className="whitespace-nowrap px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-muted">{format_log_time(entry.at, now)}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
