import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import {
    archive_href,
    archive_per_page,
    archive_search_placeholders,
    archive_tab_labels,
    archive_tabs,
    type archive_filter,
    type archive_row,
    type archive_tone,
} from "@/lib/admin/archive";
import {
    admin_card_class,
    admin_input_class,
    admin_outline_button_class,
    admin_primary_button_class,
    eyebrow_class,
    page_subtitle_class,
    page_title_class,
    row_button_padding,
} from "./admin_styles";

const date_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const day_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });

const tone_class: Record<archive_tone, string> = {
    success: "bg-agap-100 text-agap-700",
    pending: "bg-agap-warn-soft text-agap-warn",
    danger: "bg-agap-danger-soft text-agap-danger",
    neutral: "bg-agap-neutral-soft text-agap-muted",
};

const header_class = "px-1 py-[13px] text-[9px] font-semibold uppercase leading-[13.5px] tracking-[0.72px] text-agap-muted";

// The Super Admin's read-only archive (Figma "SA - HISTORICAL RECORDS"): one tab each for announcements,
// weather reports and account changes, with search, a from-date filter, paging and CSV export.
export function Archive_view({
    filter,
    rows,
    total,
    page,
    pages,
    export_href,
}: {
    filter: archive_filter;
    rows: archive_row[];
    total: number;
    page: number;
    pages: number;
    export_href: string;
}) {
    const is_filtered = Boolean(filter.q || filter.from);
    // Weather reports are daily, so their time of day means nothing.
    const format_date = (at: number) => (filter.tab === "weather" ? day_format.format(at) : date_format.format(at));

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className={eyebrow_class}>Searchable archive</p>
                    <h1 className={page_title_class}>Historical records</h1>
                    <p className={page_subtitle_class}>Read-only archive of announcements, weather observations, and account changes.</p>
                </div>
                {/* A plain link, not <Link>: the browser should download the file, not navigate the app. */}
                <a href={export_href} download className={admin_primary_button_class}>
                    Export CSV
                </a>
            </div>

            <section aria-label="Records" className={`mt-6 p-[23px] ${admin_card_class}`}>
                <nav aria-label="Record type" className="flex gap-1 border-b-[0.8px] border-agap-line">
                    {archive_tabs.map((tab) => {
                        const is_active = tab === filter.tab;
                        return (
                            <Link
                                key={tab}
                                href={archive_href({ tab, q: "", from: null, page: 1 })}
                                aria-current={is_active ? "page" : undefined}
                                className={`-mb-[0.8px] border-b-2 px-3.5 py-2.5 text-[11px] font-semibold leading-[16.5px] transition ${
                                    is_active ? "border-agap-700 text-agap-700" : "border-transparent text-agap-muted hover:text-agap-ink"
                                }`}
                            >
                                {archive_tab_labels[tab]}
                            </Link>
                        );
                    })}
                </nav>

                <Form
                    action="/dashboard/records"
                    role="search"
                    aria-label={`Filter ${archive_tab_labels[filter.tab].toLowerCase()}`}
                    className="grid grid-cols-1 gap-2.5 pt-[18px] sm:grid-cols-[minmax(0,1fr)_134px_auto]"
                >
                    {filter.tab !== "announcements" && <input type="hidden" name="tab" value={filter.tab} />}
                    <div className="relative">
                        <label htmlFor="q" className="sr-only">
                            Search records
                        </label>
                        <Image
                            src="/users/icon_search.svg"
                            alt=""
                            width={18}
                            height={18}
                            className="pointer-events-none absolute left-3 top-[11px]"
                        />
                        <input
                            id="q"
                            name="q"
                            type="search"
                            defaultValue={filter.q}
                            placeholder={archive_search_placeholders[filter.tab]}
                            className={`${admin_input_class} pl-[38px]`}
                        />
                    </div>
                    <div>
                        <label htmlFor="from" className="sr-only">
                            Records from date
                        </label>
                        <input id="from" name="from" type="date" defaultValue={filter.from ?? ""} className={admin_input_class} />
                    </div>
                    <button type="submit" className={`${admin_outline_button_class} ${row_button_padding}`}>
                        Search
                    </button>
                </Form>

                <div className="pt-[15px]">
                    {rows.length === 0 ? (
                        <div className="py-10 text-center">
                            <p className="text-xs text-agap-muted">
                                {is_filtered ? "No records match these filters." : `No ${archive_tab_labels[filter.tab].toLowerCase()} yet.`}
                            </p>
                            {is_filtered && (
                                <Link
                                    href={archive_href({ ...filter, q: "", from: null, page: 1 })}
                                    className="mt-2 inline-block text-[11px] font-semibold text-agap-700 underline"
                                >
                                    Clear filters
                                </Link>
                            )}
                        </div>
                    ) : (
                        <div className="-mx-1 overflow-x-auto">
                            <table className="w-full min-w-[680px] table-fixed text-left">
                                <colgroup>
                                    <col className="w-[44%]" />
                                    <col className="w-[20%]" />
                                    <col className="w-[22%]" />
                                    <col />
                                </colgroup>
                                <thead>
                                    <tr className="border-b-[0.8px] border-agap-line">
                                        <th scope="col" className={header_class}>
                                            Record
                                        </th>
                                        <th scope="col" className={header_class}>
                                            Recorded by
                                        </th>
                                        <th scope="col" className={header_class}>
                                            Date
                                        </th>
                                        <th scope="col" className={header_class}>
                                            Status
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.id} className="border-b-[0.8px] border-agap-line last:border-b-0">
                                            <th scope="row" className="px-1 py-[13px] font-normal">
                                                <span className="block truncate text-[11px] font-bold leading-[16.5px] text-agap-ink">
                                                    {row.title}
                                                </span>
                                                <span className="block pt-[3px] text-[9px] leading-[13.5px] text-agap-muted">{row.id}</span>
                                            </th>
                                            <td className="truncate px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-ink">{row.recorded_by}</td>
                                            <td className="px-1 py-[13px] text-[11px] leading-[16.5px] text-agap-muted">{format_date(row.at)}</td>
                                            <td className="px-1 py-[13px]">
                                                <span
                                                    className={`inline-block whitespace-nowrap rounded-full px-[9px] py-[4.6px] text-[9px] font-semibold leading-[13.5px] ${tone_class[row.tone]}`}
                                                >
                                                    {row.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {pages > 1 && (
                    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 border-t-[0.8px] border-agap-line pt-4">
                        <p className="text-[11px] leading-[16.5px] text-agap-muted">
                            Showing {(page - 1) * archive_per_page + 1}–{Math.min(page * archive_per_page, total)} of {total}
                        </p>
                        <div className="flex gap-2">
                            {page > 1 && (
                                <Link href={archive_href({ ...filter, page: page - 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
                                    Previous
                                </Link>
                            )}
                            {page < pages && (
                                <Link href={archive_href({ ...filter, page: page + 1 })} className={`${admin_outline_button_class} ${row_button_padding}`}>
                                    Next
                                </Link>
                            )}
                        </div>
                    </nav>
                )}

                <p className="mt-4 flex items-center gap-2 border-t-[0.8px] border-agap-line pt-4 text-[10px] leading-[15px] text-agap-muted">
                    <Image src="/login/icon_shield.svg" alt="" width={14} height={14} className="shrink-0" />
                    Records are retained for audit and cannot be edited or deleted.
                </p>
            </section>
        </>
    );
}
