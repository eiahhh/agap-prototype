"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { page_title, type nav_item } from "./nav_items";

type top_header_props = {
    items: nav_item[];
    name: string;
    role_label: string;
    unread: number;
    show_bell: boolean;
};

// Matches the Figma "Header" (72px bar above the main content).
export function Top_header({ items, name, role_label, unread, show_bell }: top_header_props) {
    const pathname = usePathname();
    const title = page_title(pathname, items);

    return (
        <header className="sticky top-0 z-10 flex h-[72px] items-center justify-between border-b border-agap-line bg-white/[0.88] px-6 backdrop-blur-[12px] sm:px-[34px]">
            <div className="flex items-center gap-[10px] text-[11px] leading-[16.5px]">
                <Link href="/dashboard" className="text-agap-muted hover:text-agap-ink">
                    AGAP
                </Link>
                <Image src="/nav/icon_breadcrumb_arrow.svg" alt="" width={12} height={18} />
                <span className="font-bold text-agap-ink">{title}</span>
            </div>

            <div className="flex items-center gap-[10px]">
                {show_bell && (
                    <Link
                        href="/dashboard/notifications"
                        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
                        className="relative rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agap-700/40"
                    >
                        <Image src="/nav/icon_bell.svg" alt="" width={18} height={18} />
                        {unread > 0 && (
                            <span className="absolute left-[10px] top-px size-[7px] rounded-[3.5px] border-2 border-white bg-[#d97d34]" />
                        )}
                    </Link>
                )}
                <div
                    aria-hidden="true"
                    className="grid size-9 place-items-center rounded-[18px] bg-agap-700 text-[11px] font-bold leading-[16.5px] text-white"
                >
                    {initials(name)}
                </div>
                <div className="hidden sm:block">
                    <p className="text-[11px] font-bold leading-[16.5px] text-agap-ink">{name}</p>
                    <p className="text-[9px] leading-[13.5px] text-agap-muted">{role_label}</p>
                </div>
            </div>
        </header>
    );
}

function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
    return letters.toUpperCase();
}
