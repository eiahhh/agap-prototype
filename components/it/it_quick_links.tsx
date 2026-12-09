import Link from "next/link";
import { admin_card_class, eyebrow_class } from "@/components/admin/admin_styles";

type it_quick_link = {
    label: string;
    icon: string; // from the Figma "IT - DASHBOARD" sidebar
    href: string;
};

// Shortcuts styled like the sidebar items in the Figma "IT - DASHBOARD" frame.
export const it_quick_links: readonly it_quick_link[] = [
    { label: "System Monitoring", icon: "/it/icon_monitoring.svg", href: "/dashboard/monitoring" },
    { label: "Security Logs", icon: "/it/icon_security_logs.svg", href: "/dashboard/security" },
    { label: "User Access", icon: "/it/icon_user_access.svg", href: "/dashboard/access" },
    { label: "Maintenance", icon: "/it/icon_maintenance.svg", href: "/dashboard/maintenance" },
];

const item_class = "flex items-center gap-3 rounded-[12px] px-[13px] py-[11px] text-xs leading-[18px]";

export function It_quick_links({ links = it_quick_links }: { links?: readonly it_quick_link[] }) {
    return (
        <section aria-labelledby="quick-links-heading" className={`mt-5 p-[22px] ${admin_card_class}`}>
            <p className={eyebrow_class}>Tools</p>
            <h2 id="quick-links-heading" className="pt-1 text-lg leading-[23.4px] text-agap-ink">
                Quick links
            </h2>
            <ul className="grid grid-cols-1 gap-[5px] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                {links.map((link) => (
                    <li key={link.label}>
                        <Link
                            href={link.href}
                            className={`${item_class} bg-agap-50 font-semibold text-agap-700 outline-none transition hover:bg-agap-100 focus-visible:ring-2 focus-visible:ring-agap-700/30`}
                        >
                            <Icon src={link.icon} />
                            {link.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Icon({ src }: { src: string }) {
    // eslint-disable-next-line @next/next/no-img-element -- fixed-size icon from the Figma frame
    return <img src={src} alt="" width={18} height={18} className="shrink-0" />;
}
