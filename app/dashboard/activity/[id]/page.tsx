import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { admin_card_class, eyebrow_class, page_subtitle_class, page_title_class } from "@/components/admin/admin_styles";
import { describe_activity } from "@/lib/admin/activity_detail";
import { find_activity } from "@/lib/admin/system_activity";
import { require_permission } from "@/lib/auth/current_user";

export const metadata: Metadata = {
    title: "AGAP | Activity Detail",
};

const when_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "full", timeStyle: "medium", timeZone: "Asia/Manila" });

export default function activity_detail_page({ params }: PageProps<"/dashboard/activity/[id]">) {
    return (
        <main className="flex-1 bg-agap-mist px-6 py-[34px] sm:px-[34px]">
            <div className="mx-auto w-full max-w-[760px]">
                <Link href="/dashboard/activity" className="text-[11px] font-semibold leading-[16.5px] text-agap-700 underline">
                    Back to system activity
                </Link>
                <Suspense fallback={<p className="mt-8 text-xs text-agap-muted">Loading entry…</p>}>
                    <Entry params={params} />
                </Suspense>
            </div>
        </main>
    );
}

// Reads the session, so it streams in behind the Suspense boundary.
async function Entry({ params }: { params: Promise<{ id: string }> }) {
    const viewer = await require_permission("system.logs");
    const { id } = await params;
    const entry = /^\d+$/.test(id) ? await find_activity(Number(id)) : null;

    if (!entry) {
        return (
            <div className="pt-6">
                <h1 className={page_title_class}>Entry not found</h1>
                <p className={page_subtitle_class}>The activity log is kept in memory, so entries are cleared when the server restarts.</p>
            </div>
        );
    }

    const detail = await describe_activity(entry, viewer.role);

    return (
        <>
            <div className="pt-6">
                <p className={eyebrow_class}>
                    {detail.category} · {detail.event_id}
                </p>
                <h1 className={page_title_class}>{detail.title}</h1>
                <p className={page_subtitle_class}>{when_format.format(detail.at)}</p>
            </div>

            <section aria-labelledby="entry-heading" className={`mt-6 p-[22px] ${admin_card_class}`}>
                <h2 id="entry-heading" className="pb-[15px] text-base font-medium text-agap-ink">
                    What happened
                </h2>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-[140px_minmax(0,1fr)]">
                    <Row label="Action">{detail.action}</Row>
                    <Row label="Done by">
                        {detail.actor_href ? (
                            <Link href={detail.actor_href} className="font-semibold text-agap-700 underline">
                                {detail.actor}
                            </Link>
                        ) : (
                            detail.actor
                        )}
                        {detail.actor_role && <span className="text-agap-muted"> · {detail.actor_role}</span>}
                        {!detail.actor_role && <span className="text-agap-muted"> · No account</span>}
                    </Row>
                    <Row label="When">{when_format.format(detail.at)}</Row>
                    {detail.detail && <Row label="Details">{detail.detail}</Row>}
                    {detail.related && (
                        <Row label="Related">
                            {detail.related.href ? (
                                <Link href={detail.related.href} className="font-semibold text-agap-700 underline">
                                    {detail.related.label}
                                </Link>
                            ) : (
                                detail.related.label
                            )}
                        </Row>
                    )}
                    <Row label="Event ID">{detail.event_id}</Row>
                </dl>
                <p className="mt-5 border-t-[0.8px] border-agap-line pt-4 text-[11px] leading-[16.5px]">
                    <Link href={detail.actor_activity_href} className="font-semibold text-agap-700 underline">
                        See all activity by {detail.actor}
                    </Link>
                </p>
            </section>
        </>
    );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <>
            <dt className="text-[10px] leading-[15px] text-agap-muted sm:pt-px">{label}</dt>
            <dd className="min-w-0 break-words text-[11px] leading-[16.5px] text-agap-ink">{children}</dd>
        </>
    );
}
