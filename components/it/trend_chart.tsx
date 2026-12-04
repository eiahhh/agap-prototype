import { admin_card_class, eyebrow_class } from "@/components/admin/admin_styles";

export type trend_point = {
    key: string;
    label: string; // the hour, for the tooltip and the table view
    value: number | null; // null when there is no data for that hour
    is_alert?: boolean; // drawn in the warning color, as in the Figma frame
};

// Bar chart card from the Figma "IT - SYSTEM MONITORING" frame ("Last 24 hours · Response time"):
// one bar per hour, warning bars in amber, hover titles, and a table for screen readers.
export function Trend_chart({
    id,
    title,
    summary,
    points,
    format,
}: {
    id: string;
    title: string;
    summary: string; // e.g. "Avg 230 ms"
    points: trend_point[];
    format: (value: number) => string;
}) {
    const max = Math.max(1, ...points.map((point) => point.value ?? 0));
    const has_data = points.some((point) => point.value !== null);

    return (
        <section aria-labelledby={`${id}-heading`} className={`p-[22px] ${admin_card_class}`}>
            <div className="flex items-end justify-between gap-3">
                <div>
                    <p className={eyebrow_class}>Last 24 hours</p>
                    <h2 id={`${id}-heading`} className="pt-1 text-lg leading-[23.4px] text-agap-ink">
                        {title}
                    </h2>
                </div>
                <p className="text-[10px] font-semibold leading-[15px] text-agap-700">{summary}</p>
            </div>

            <figure className="m-0">
                <div aria-hidden className="flex h-[140px] items-end gap-[3px] pt-5">
                    {points.map((point) =>
                        point.value === null ? (
                            <span key={point.key} title={`${point.label} · no data`} className="h-[2px] min-w-px flex-1 rounded-t-[3px] bg-agap-line" />
                        ) : (
                            <span
                                key={point.key}
                                title={`${point.label} · ${format(point.value)}`}
                                className={`min-w-px flex-1 rounded-t-[3px] ${point.is_alert ? "bg-agap-warn" : "bg-agap-300"}`}
                                style={{ height: `${Math.max(2, (point.value / max) * 100)}%` }}
                            />
                        ),
                    )}
                </div>
                <div className="mt-[18px] flex justify-between border-t-[0.8px] border-agap-line pt-[13px] text-[9px] leading-[13.5px] text-agap-muted">
                    <span>24h ago</span>
                    {!has_data && <span>No page loads yet</span>}
                    <span>Now</span>
                </div>
                {/* sr-only on a <table> itself doesn't clip it (tables grow to fit), so hide a wrapper. */}
                <div className="sr-only">
                    <table>
                        <caption>{title} by hour</caption>
                        <thead>
                            <tr>
                                <th scope="col">Hour</th>
                                <th scope="col">{title}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {points.map((point) => (
                                <tr key={point.key}>
                                    <th scope="row">{point.label}</th>
                                    <td>{point.value === null ? "No data" : format(point.value)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </figure>
        </section>
    );
}
