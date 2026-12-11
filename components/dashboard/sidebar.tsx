"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Agap_logo } from "@/components/login/agap_logo";
import { logout } from "@/app/login/actions";
import { active_href, type nav_item } from "./nav_items";

type sidebar_props = {
    items: nav_item[];
    role_label: string;
    unread: number;
};

// Matches the Figma sidebar (248px "App" column in every dashboard frame).
export function Sidebar({ items, role_label, unread }: sidebar_props) {
    const pathname = usePathname();
    const current = active_href(pathname, items);
    const list_ref = useRef<HTMLUListElement>(null);

    // On phones the menu is one sideways row: keep the current page's item in view.
    useEffect(() => {
        const list = list_ref.current;
        const link = list?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!list || !link || list.scrollWidth <= list.clientWidth) return;
        list.scrollLeft = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2;
    }, [current]);

    return (
        <aside className="flex w-full flex-col border-b border-agap-line bg-white px-[18px] py-4 lg:sticky lg:py-[26px] lg:top-0 lg:h-screen lg:w-[248px] lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between px-2 lg:pb-6">
                <Link href="/dashboard" aria-label="AGAP dashboard home">
                    <Agap_logo tone="dark" />
                </Link>
                <div className="lg:hidden">
                    <Sign_out_button />
                </div>
            </div>

            <div className="hidden pb-5 lg:block">
                <div className="flex flex-col rounded-[10px] bg-agap-50 p-[14px]">
                    <p className="text-[10px] uppercase leading-[15px] tracking-[0.8px] text-agap-muted">Signed in as</p>
                    <p className="py-[3px] text-xs font-bold leading-[18px] text-agap-ink">{role_label}</p>
                    <p className="text-[10px] leading-[15px] text-agap-muted">Authorized session</p>
                </div>
            </div>

            <nav aria-label="Dashboard" className="mt-3 lg:mt-0">
                <ul ref={list_ref} className="relative -mx-[18px] flex gap-[5px] overflow-x-auto px-[18px] lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
                    {items.map((item) => {
                        const active = item.href === current;
                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    prefetch={false}
                                    aria-current={active ? "page" : undefined}
                                    className={`flex items-center gap-3 whitespace-nowrap px-[13px] py-[11px] text-xs leading-[18px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agap-700/40 ${
                                        active
                                            ? "rounded-[10px] bg-agap-50 font-semibold text-agap-700"
                                            : "rounded-xl font-medium text-agap-muted hover:bg-agap-mist hover:text-agap-ink"
                                    }`}
                                >
                                    <Nav_icon src={item.icon} />
                                    <span>{item.label}</span>
                                    {item.badge === "notifications" && unread > 0 && (
                                        <span className="ml-auto grid size-5 place-items-center rounded-[10px] bg-agap-700 text-[10px] font-medium leading-[15px] text-white">
                                            <span className="sr-only">Unread: </span>
                                            {unread > 99 ? "99+" : unread}
                                        </span>
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className="mt-6 hidden flex-1 flex-col justify-end lg:flex">
                <div className="border-t border-agap-line px-1 pt-4">
                    <Sign_out_button />
                </div>
            </div>
        </aside>
    );
}

function Sign_out_button() {
    return (
        <form action={logout}>
            <button
                type="submit"
                className="px-1 py-[5px] text-[10px] leading-[15px] text-agap-muted hover:text-agap-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agap-700/40"
            >
                Sign out
            </button>
        </form>
    );
}

// The Figma icon file is used as a mask so it takes the item's text colour (green when active).
function Nav_icon({ src }: { src: string }) {
    return (
        <span
            aria-hidden="true"
            className="size-[18px] shrink-0 bg-current"
            style={{ mask: `url(${src}) center / 18px 18px no-repeat`, WebkitMask: `url(${src}) center / 18px 18px no-repeat` }}
        />
    );
}
