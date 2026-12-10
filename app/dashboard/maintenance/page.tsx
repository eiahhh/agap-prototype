import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { admin_card_class, eyebrow_class, page_subtitle_class, page_title_class } from "@/components/admin/admin_styles";
import { Maintenance_mode_controls, Maintenance_toast_provider, Restore_button, Run_backup_button } from "@/components/it/maintenance_controls";
import { format_log_time } from "@/components/it/user_log_table";
import { require_permission } from "@/lib/auth/current_user";
import { backup_retention, format_backup_size } from "@/lib/it/backups";
import { maintenance_message_max } from "@/lib/it/maintenance";
import { format_backup_time, get_maintenance_view } from "@/lib/it/maintenance_tasks";

export const metadata: Metadata = {
    title: "AGAP | Maintenance",
};

const badge = "rounded-full px-[9px] py-[5px] text-[9px] font-semibold leading-[13.5px] whitespace-nowrap";
const card_heading = "pt-1 text-xl font-normal leading-6 tracking-[-0.4px] text-agap-ink";

const health_badge = {
    healthy: { label: "Healthy", class_name: "bg-agap-100 text-agap-700" },
    overdue: { label: "Overdue", class_name: "bg-agap-warn-soft text-agap-warn" },
    none: { label: "No backups", class_name: "bg-agap-warn-soft text-agap-warn" },
    failing: { label: "Last backup failed", class_name: "bg-red-100 text-red-800" },
} as const;

// Figma "IT - MAINTENANCE" and "IT - M (TURNED ON)". The frames' left column holds scheduled
// windows, which the card doesn't ask for; it lists past backups instead, in the same card style.
export default function maintenance_page() {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[1120px]">
                <Suspense fallback={<p className="text-xs text-agap-muted">Loading maintenance…</p>}>
                    <Maintenance />
                </Suspense>
            </div>
        </main>
    );
}

async function Maintenance() {
    await require_permission("system.maintenance");
    await connection();
    const { now, maintenance, backups, status } = await get_maintenance_view();
    const health = health_badge[status.health];

    return (
        <Maintenance_toast_provider>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className={eyebrow_class}>Technical operations</p>
                    <h1 className={page_title_class}>Maintenance</h1>
                    <p className={page_subtitle_class}>Backups and maintenance mode.</p>
                </div>
                {maintenance.is_on ? (
                    <span className={`${badge} bg-agap-warn-soft text-agap-warn`}>Maintenance mode on</span>
                ) : (
                    <span className={`${badge} bg-agap-100 text-agap-700`}>System live</span>
                )}
            </div>

            {maintenance.is_on && (
                <div role="status" className="mt-6 rounded-[10px] border-[0.8px] border-agap-warn/30 bg-agap-warn-soft px-5 py-4">
                    <p className="text-sm font-semibold leading-[21px] text-agap-warn">Maintenance mode is active</p>
                    <p className="pt-0.5 text-[11px] leading-[17px] text-agap-ink/80">
                        Only IT Staff can sign in or use the portal. Everyone else sees your message
                        {maintenance.changed_at ? ` (turned on by ${maintenance.changed_by}, ${format_log_time(maintenance.changed_at, now)})` : ""}.
                    </p>
                </div>
            )}

            <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,652fr)_minmax(0,317fr)]">
                <Card eyebrow="Restore points" title="Past backups" badge={<span className={`${badge} bg-agap-50 text-agap-500`}>{backups.length} kept</span>}>
                    {backups.length === 0 ? (
                        <p className="pt-4 text-[11px] leading-[16.5px] text-agap-muted">No backups yet. Run one with “Run backup now”.</p>
                    ) : (
                        <ul aria-label="Past backups" className="pt-3">
                            {backups.map((backup) => {
                                const label = format_backup_time(backup.created_at);
                                return (
                                    <li key={backup.id} className="flex items-center justify-between gap-4 border-b-[0.8px] border-agap-line py-3 last:border-b-0">
                                        <div className="min-w-0">
                                            <p className="flex flex-wrap items-center gap-2 text-xs leading-[17px] text-agap-ink">
                                                {format_log_time(backup.created_at, now)}
                                                {backup.restored_at && <span className={`${badge} bg-agap-warn-soft text-agap-warn`}>Restored {format_backup_time(backup.restored_at)}</span>}
                                            </p>
                                            <p className="pt-[3px] text-[10px] leading-[15px] text-agap-muted">
                                                By {backup.created_by} · {backup.users} accounts · {backup.announcements} announcements · {backup.tables} tables ·{" "}
                                                {format_backup_size(backup.size_bytes)} · {backup.storage}
                                            </p>
                                        </div>
                                        <Restore_button backup_id={backup.id} label={label} is_maintenance_on={maintenance.is_on} />
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                    {backups.length > 0 && !maintenance.is_on && (
                        <p className="pt-3 text-[10px] leading-[15px] text-agap-muted">Turn on maintenance mode to restore a backup.</p>
                    )}
                </Card>

                <div className="grid gap-5">
                    <Card eyebrow="Data protection" title="Backups" badge={<span className={`${badge} ${health.class_name}`}>{health.label}</span>}>
                        <dl className="grid gap-2.5 pt-4 text-[10px] leading-[15px]">
                            <Fact label="Last backup" value={backups[0] ? format_log_time(backups[0].created_at, now) : "None yet"} />
                            <Fact label="Schedule" value="Daily at 2:00 AM" />
                            <Fact label="Retention" value={`Last ${backup_retention} backups`} />
                            <Fact label="Stored in" value={status.storage ?? "Not set up"} />
                        </dl>
                        {status.health === "failing" && status.last_run?.error && (
                            <p role="alert" className="pt-3 text-[10px] leading-[15px] text-red-800">
                                {status.last_run.trigger === "scheduled" ? "The daily backup" : "The last backup"} failed {format_log_time(status.last_run.at, now)}:{" "}
                                {status.last_run.error}
                            </p>
                        )}
                        {status.storage_error && <p role="alert" className="pt-3 text-[10px] leading-[15px] text-red-800">{status.storage_error}</p>}
                        <div className="pt-5">
                            <Run_backup_button />
                        </div>
                    </Card>

                    <Card eyebrow="Availability" title="Maintenance mode">
                        <p className="pt-2 text-[11px] leading-[17px] text-agap-muted">
                            Pause sign-ins for everyone except IT Staff while you do disruptive work.
                        </p>
                        <Maintenance_mode_controls
                            key={`${maintenance.is_on}-${maintenance.message}`}
                            is_on={maintenance.is_on}
                            message={maintenance.message}
                            max_length={maintenance_message_max}
                        />
                    </Card>
                </div>
            </div>
        </Maintenance_toast_provider>
    );
}

function Card({ eyebrow, title, badge, children }: { eyebrow: string; title: string; badge?: ReactNode; children: ReactNode }) {
    return (
        <section aria-label={title} className={`relative p-[23px] ${admin_card_class}`}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className={eyebrow_class}>{eyebrow}</p>
                    <h2 className={card_heading}>{title}</h2>
                </div>
                {badge && <div className="pt-[9.5px]">{badge}</div>}
            </div>
            {children}
        </section>
    );
}

function Fact({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-3">
            <dt className="text-agap-muted">{label}</dt>
            <dd className="text-agap-ink">{value}</dd>
        </div>
    );
}
