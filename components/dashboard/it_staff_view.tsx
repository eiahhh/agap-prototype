import { Quick_links } from "@/components/admin/quick_links";
import { eyebrow_class, page_subtitle_class, page_title_class } from "@/components/admin/admin_styles";
import { Health_cards } from "@/components/it/health_cards";
import { it_quick_links } from "@/components/it/it_quick_links";
import { Security_widgets } from "@/components/it/security_widgets";
import type { demo_user } from "@/lib/auth/demo_users";
import { get_it_overview, type it_overview } from "@/lib/it/overview";

// Matches the Figma "IT - DASHBOARD" frame.
export function It_staff_view({ user }: { user: demo_user }) {
    const overview = get_it_overview();

    return (
        <section aria-label={`IT Staff dashboard for ${user.name}`} className="mx-auto w-full max-w-[1120px]">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className={eyebrow_class}>Technical operations</p>
                    <h1 className={page_title_class}>System health</h1>
                    <p className={page_subtitle_class}>Monitor service status, security events, and maintenance.</p>
                </div>
                <Status_badge overview={overview} />
            </div>

            <Health_cards overview={overview} />
            <Security_widgets overview={overview.security} />
            <Quick_links links={it_quick_links} />
        </section>
    );
}

function Status_badge({ overview }: { overview: it_overview }) {
    const { errors, response_time } = overview.health;
    const needs_attention = errors.status === "attention" || response_time.status === "attention";

    return (
        <p
            className={`rounded-full px-[9px] py-[5px] text-[9px] font-semibold leading-[13.5px] ${
                needs_attention ? "bg-agap-danger-soft text-agap-danger" : "bg-agap-100 text-agap-700"
            }`}
        >
            {needs_attention ? "Some services need attention" : "All core services online"}
        </p>
    );
}
