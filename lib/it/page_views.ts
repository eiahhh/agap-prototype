// PROTOTYPE ONLY: page visits are kept in server memory and are lost on restart.
// Replace with a real audit log table before production. No Next.js imports, so proxy.ts can use it.
//
// Kept on globalThis because the proxy and the pages can load separate copies of this module.

export type page_view = {
    id: number;
    at: number;
    user_id: string;
    path: string;
};

// A user reopening the same page within this window is one visit (covers auto-refresh and back/forward).
export const repeat_window_ms = 5 * 60_000;
const max_views = 5_000;

type page_view_store = { views: page_view[]; next_id: number };

const global_store = globalThis as typeof globalThis & { __agap_page_views?: page_view_store };

function store(): page_view_store {
    global_store.__agap_page_views ??= { views: [], next_id: 1 };
    return global_store.__agap_page_views;
}

// Router prefetches, server actions and dev reloads aren't someone opening a page.
export function is_page_visit(method: string, headers: Headers): boolean {
    if (method !== "GET") return false;
    for (const name of ["next-router-prefetch", "next-router-segment-prefetch", "next-action", "next-hmr-refresh"]) {
        if (headers.has(name)) return false;
    }
    const purpose = `${headers.get("sec-purpose") ?? ""} ${headers.get("purpose") ?? ""}`.toLowerCase();
    return !purpose.includes("prefetch");
}

// Returns false when it was a repeat of the same user's last visit to this page.
export function record_page_view(user_id: string, path: string, at = Date.now()): boolean {
    const { views } = store();
    const last = views.findLast((view) => view.user_id === user_id);
    if (last && last.path === path && at - last.at < repeat_window_ms) return false;

    const state = store();
    views.push({ id: state.next_id++, at, user_id, path });
    if (views.length > max_views) views.splice(0, views.length - max_views);
    return true;
}

export function list_page_views(): readonly page_view[] {
    return store().views;
}

// Test helper.
export function clear_page_views() {
    global_store.__agap_page_views = { views: [], next_id: 1 };
}
