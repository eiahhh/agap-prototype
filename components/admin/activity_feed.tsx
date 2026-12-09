import Link from "next/link";
import {
    activity_categories,
    activity_category_labels,
    activity_category_of,
    activity_href,
    activity_title,
    type activity_category,
    type activity_day,
    type activity_filter,
} from "@/lib/admin/activity_feed";

const time_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });

export const category_dot_class: Record<activity_category, string> = {
    accounts: "bg-agap-700",
    roles: "bg-amber-500",
    records: "bg-agap-500",
    sign_ins: "bg-agap-muted",
    system: "bg-agap-warn",
};

// "All / Accounts / Roles / Records / Sign-ins / System" chips. Each keeps the other filters and goes back to page 1.
export function Category_chips({ filter }: { filter: activity_filter }) {
    const chip = (category: activity_category | null, label: string) => {
        const is_active = filter.category === category;
        return (
            <Link
                key={label}
                href={activity_href({ ...filter, category, page: 1 })}
                aria-current={is_active ? "page" : undefined}
                className={`rounded-[8px] px-[13px] py-2 text-[10px] font-semibold leading-[15px] transition ${
                    is_active ? "bg-agap-700 text-white" : "bg-agap-50 text-agap-700 hover:bg-agap-100"
                }`}
            >
                {label}
            </Link>
        );
    };
    return (
        <nav aria-label="Filter by category" className="flex flex-wrap gap-1.5">
            {chip(null, "All")}
            {activity_categories.map((category) => chip(category, activity_category_labels[category]))}
        </nav>
    );
}

// Entries grouped by day, newest first. Each row opens that entry's detail page.
export function Activity_feed({ days }: { days: activity_day[] }) {
    return (
        <div className="flex flex-col gap-[14px]">
            {days.map((day) => (
                <section key={day.date} aria-label={day.label}>
                    <h2 className="text-[9px] font-semibold uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted">{day.label}</h2>
                    <ol className="mt-1.5 flex flex-col divide-y-[0.8px] divide-agap-line">
                        {day.entries.map((entry) => {
                            const category = activity_category_of[entry.kind];
                            return (
                                <li key={entry.id}>
                                    <Link
                                        href={`/dashboard/activity/${entry.id}`}
                                        className="-mx-2 flex items-center gap-3 rounded-[10px] px-2 py-3 transition hover:bg-agap-field focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-agap-700/30"
                                    >
                                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-agap-50">
                                            <span className={`size-2.5 rounded-full ${category_dot_class[category]}`} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[11px] font-bold leading-[16.5px] text-agap-ink">
                                                {activity_title(entry)}
                                            </span>
                                            <span className="block truncate pt-[3px] text-[9px] leading-[13.5px] text-agap-muted">
                                                {entry.actor} · {activity_category_labels[category]}
                                            </span>
                                        </span>
                                        <time dateTime={new Date(entry.at).toISOString()} className="shrink-0 text-[11px] leading-[16.5px] text-agap-muted">
                                            {time_format.format(entry.at)}
                                        </time>
                                    </Link>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            ))}
        </div>
    );
}
