import Link from "next/link";
import { role_labels } from "@/lib/auth/demo_users";
import { user_log_action_labels, type user_log_action, type user_log_entry } from "@/lib/it/user_logs";

const badge_class: Record<user_log_action, string> = {
    sign_in: "bg-agap-100 text-agap-700",
    sign_out: "bg-agap-neutral-soft text-agap-muted",
    sign_in_failed: "bg-agap-warn-soft text-agap-warn",
    page_view: "bg-agap-50 text-agap-500",
    action: "bg-[#eaf2fb] text-[#2f5f8f]",
};

const clock_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
const date_format = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });
const day_format = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });

// "Today · 9:42 AM", "Yesterday · 1:32 PM", "Jul 22 · 11:08 PM", as in the Figma Security Logs frame.
export function format_log_time(at: number, now: number): string {
    const day = day_format.format(at);
    const label = day === day_format.format(now) ? "Today" : day === day_format.format(now - 86_400_000) ? "Yesterday" : date_format.format(at);
    return `${label} · ${clock_format.format(at)}`;
}

// Event table from the Figma "IT - SECURITY LOGS" frame.
export function User_log_table({ entries, now }: { entries: user_log_entry[]; now: number }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
                <thead>
                    <tr className="border-b-[0.8px] border-agap-line text-[9px] uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">
                        <th scope="col" className="px-1 py-[13px] font-semibold">Event</th>
                        <th scope="col" className="px-1 py-[13px] font-semibold">Account</th>
                        <th scope="col" className="px-1 py-[13px] font-semibold">Details</th>
                        <th scope="col" className="w-[140px] px-1 py-[13px] font-semibold">Time</th>
                    </tr>
                </thead>
                <tbody className="divide-y-[0.8px] divide-agap-line">
                    {entries.map((entry) => (
                        <tr key={entry.key}>
                            <td className="whitespace-nowrap px-1 py-3">
                                <span className={`rounded-full px-[9px] py-[4px] text-[9px] font-semibold leading-[13.5px] ${badge_class[entry.action]}`}>
                                    {user_log_action_labels[entry.action]}
                                </span>
                            </td>
                            <td className="px-1 py-3">
                                <span className="block text-[11px] font-bold leading-[16.5px] text-agap-ink">{entry.user}</span>
                                <span className="block text-[9px] leading-[13.5px] text-agap-muted">
                                    {entry.role ? role_labels[entry.role] : "No account"}
                                </span>
                            </td>
                            <td className="px-1 py-3 text-[11px] leading-[16.5px] text-agap-ink">
                                {entry.href ? (
                                    <Link href={entry.href} className="hover:underline">
                                        {entry.detail}
                                    </Link>
                                ) : (
                                    entry.detail
                                )}
                            </td>
                            <td className="whitespace-nowrap px-1 py-3 text-[11px] leading-[16.5px] text-agap-muted">{format_log_time(entry.at, now)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
