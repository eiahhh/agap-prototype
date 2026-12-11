import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { admin_card_class, eyebrow_class, page_subtitle_class, page_title_class } from "@/components/admin/admin_styles";
import { format_time_ago } from "@/components/cdrrmo/inbox_notifications";
import { Access_toast_provider, Lock_button, Request_buttons, Revoke_button } from "@/components/it/access_actions";
import { format_log_time } from "@/components/it/user_log_table";
import { initials } from "@/lib/admin/user_list";
import { require_permission } from "@/lib/auth/current_user";
import { role_labels } from "@/lib/auth/demo_users";
import { get_session } from "@/lib/auth/session";
import { get_user_access_view, type access_request, type account_row, type session_row } from "@/lib/it/user_access";

export const metadata: Metadata = {
    title: "AGAP | User Access",
};

const tabs = [
    { key: "requests", label: "Access requests" },
    { key: "sessions", label: "Active sessions" },
    { key: "accounts", label: "Accounts" },
] as const;
type tab = (typeof tabs)[number]["key"];

const request_status_badge: Record<Exclude<access_request["status"], "pending">, { label: string; class_name: string }> = {
    approved: { label: "Approved", class_name: "bg-agap-100 text-agap-700" },
    denied: { label: "Denied", class_name: "bg-agap-danger-soft text-agap-danger" },
    expired: { label: "Lock expired", class_name: "bg-agap-neutral-soft text-agap-muted" },
};

const badge = "rounded-full px-[9px] py-[5px] text-[9px] font-semibold leading-[13.5px] whitespace-nowrap";
const th = "px-1 py-[13px] font-semibold";
const td = "px-1 py-[13px] text-[11px] leading-[16.5px]";

// Figma "IT - USER ACCESS" (Access requests) and "IT - UA (ACTIVE SESSIONS)". The Accounts tab isn't
// in the frames: it lists every account so one that isn't signed in can still be locked or unlocked.
export default function user_access_page({ searchParams }: PageProps<"/dashboard/access">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <Suspense fallback={<p className="text-xs text-agap-muted">Loading user access…</p>}>
                    <User_access search_params={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session and the URL, so it streams in behind the Suspense boundary.
async function User_access({ search_params }: { search_params: Promise<Record<string, string | string[] | undefined>> }) {
    const staff = await require_permission("system.logs");
    const requested = (await search_params).tab;
    const active: tab = tabs.some((candidate) => candidate.key === requested) ? (requested as tab) : "requests";
    const { now, requests, sessions, accounts } = await get_user_access_view((await get_session())?.session_id ?? null);
    const pending = requests.filter((request) => request.status === "pending").length;

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className={eyebrow_class}>Role-based access</p>
                    <h1 className={page_title_class}>User access</h1>
                    <p className={page_subtitle_class}>Handle access requests and manage active sessions.</p>
                </div>
                {pending > 0 && <span className={`${badge} bg-agap-warn-soft text-agap-warn`}>{pending} pending</span>}
            </div>

            <section aria-label="User access" className={`mt-6 p-[23px] ${admin_card_class}`}>
                <nav aria-label="User access sections" className="flex gap-1 overflow-x-auto border-b-[0.8px] border-agap-line">
                    {tabs.map((candidate) => {
                        const is_active = candidate.key === active;
                        return (
                            <Link
                                key={candidate.key}
                                href={candidate.key === "requests" ? "/dashboard/access" : `/dashboard/access?tab=${candidate.key}`}
                                aria-current={is_active ? "page" : undefined}
                                className={`-mb-[0.8px] whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[11px] font-semibold leading-[16.5px] transition ${
                                    is_active ? "border-agap-700 text-agap-700" : "border-transparent text-agap-muted hover:text-agap-ink"
                                }`}
                            >
                                {candidate.label}
                            </Link>
                        );
                    })}
                </nav>

                <Access_toast_provider>
                    <div className="pt-[18px]">
                        {active === "requests" && <Requests requests={requests} now={now} />}
                        {active === "sessions" && <Sessions rows={sessions} now={now} />}
                        {active === "accounts" && <Accounts rows={accounts} staff={staff} />}
                    </div>
                </Access_toast_provider>
            </section>
        </>
    );
}

function Avatar({ name }: { name: string }) {
    return (
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-agap-700 text-[10px] font-bold leading-[15px] text-white">
            {initials(name)}
        </span>
    );
}

function Empty({ text }: { text: string }) {
    return <p className="py-10 text-center text-xs text-agap-muted">{text}</p>;
}

function Requests({ requests, now }: { requests: access_request[]; now: number }) {
    if (requests.length === 0) return <Empty text="No access requests. Accounts locked after failed sign-ins show up here." />;
    return (
        <ul className="divide-y-[0.8px] divide-agap-line">
            {requests.map((request) => (
                <li key={request.id} className="flex flex-wrap items-center gap-x-[14px] gap-y-3 py-[20px] sm:flex-nowrap">
                    <Avatar name={request.user.name} />
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold leading-[16.5px] text-agap-ink">
                            {request.user.name} · {role_labels[request.user.role]}
                        </p>
                        <p className="pt-[3px] text-[10px] leading-[15px] text-agap-muted">{request.reason}</p>
                        <p className="pt-[5px] text-[9px] leading-[13.5px] text-agap-muted">{format_log_time(request.at, now)}</p>
                    </div>
                    {request.status === "pending" ? (
                        <Request_buttons request_id={request.id} name={request.user.name} />
                    ) : (
                        <span className={`${badge} ${request_status_badge[request.status].class_name}`}>{request_status_badge[request.status].label}</span>
                    )}
                </li>
            ))}
        </ul>
    );
}

function Sessions({ rows, now }: { rows: session_row[]; now: number }) {
    if (rows.length === 0) return <Empty text="Nobody is signed in." />;
    return (
        <div className="relative overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
                <thead>
                    <tr className="border-b-[0.8px] border-agap-line text-[9px] uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">
                        <th scope="col" className={th}>User</th>
                        <th scope="col" className={th}>Device</th>
                        <th scope="col" className={th}>IP address</th>
                        <th scope="col" className={th}>Since</th>
                        <th scope="col" className={th}>Last active</th>
                        <th scope="col" className={`${th} text-right`}>
                            <span className="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y-[0.8px] divide-agap-line">
                    {rows.map((row) => (
                        <tr key={row.session_id}>
                            <td className={td}>
                                <div className="flex items-center gap-2.5">
                                    <Avatar name={row.user.name} />
                                    <span>
                                        <span className="block font-bold text-agap-ink">{row.user.name}</span>
                                        <span className="block text-[9px] leading-[13.5px] text-agap-muted">
                                            {row.user.role_label} · {row.access}
                                        </span>
                                    </span>
                                </div>
                            </td>
                            <td className={`${td} text-agap-ink`}>{row.device}</td>
                            <td className={`${td} whitespace-nowrap font-mono text-[10px] text-agap-ink`}>{row.ip}</td>
                            <td className={`${td} whitespace-nowrap text-agap-ink`}>{format_log_time(row.since, now)}</td>
                            <td className={`${td} whitespace-nowrap text-agap-muted`}>{format_time_ago(row.last_active_at, now)}</td>
                            <td className={`${td} text-right`}>
                                {row.is_current ? (
                                    <span className={`${badge} bg-agap-100 text-agap-700`}>This session</span>
                                ) : (
                                    <Revoke_button session_id={row.session_id} label={`${row.user.name}'s session on ${row.device}`} />
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Accounts({ rows, staff }: { rows: account_row[]; staff: { id: string; role: string } }) {
    return (
        <div className="relative overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
                <thead>
                    <tr className="border-b-[0.8px] border-agap-line text-[9px] uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">
                        <th scope="col" className={th}>User</th>
                        <th scope="col" className={th}>Role</th>
                        <th scope="col" className={th}>Access level</th>
                        <th scope="col" className={th}>Sessions</th>
                        <th scope="col" className={th}>Status</th>
                        <th scope="col" className={`${th} text-right`}>
                            <span className="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody className="divide-y-[0.8px] divide-agap-line">
                    {rows.map((row) => {
                        // The same rules the action checks, so the page doesn't offer a button that will be refused.
                        const can_lock = row.id !== staff.id && (row.role_label !== role_labels.super_admin || staff.role === "super_admin");
                        return (
                            <tr key={row.id}>
                                <td className={td}>
                                    <div className="flex items-center gap-2.5">
                                        <Avatar name={row.name} />
                                        <span className="min-w-0">
                                            <span className="block font-bold text-agap-ink">{row.name}</span>
                                            <span className="block truncate text-[9px] leading-[13.5px] text-agap-muted">{row.email}</span>
                                        </span>
                                    </div>
                                </td>
                                <td className={`${td} text-agap-ink`}>{row.role_label}</td>
                                <td className={`${td} text-agap-ink`}>{row.access}</td>
                                <td className={`${td} text-agap-muted`}>{row.sessions === 0 ? "Not signed in" : `${row.sessions} open`}</td>
                                <td className={td}>
                                    <span className={`${badge} ${row.is_locked ? "bg-agap-danger-soft text-agap-danger" : "bg-agap-100 text-agap-700"}`}>
                                        {row.is_locked ? "Locked" : "Active"}
                                    </span>
                                </td>
                                <td className={`${td} text-right`}>
                                    {(can_lock || row.is_locked) && <Lock_button user_id={row.id} name={row.name} is_locked={row.is_locked} />}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
