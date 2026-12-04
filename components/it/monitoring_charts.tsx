import type { hourly_bucket } from "@/lib/it/system_health";
import { slow_response_ms } from "@/lib/it/system_health";
import { Trend_chart } from "./trend_chart";

const hour_format = new Intl.DateTimeFormat("en-PH", { hour: "numeric", timeZone: "Asia/Manila" });

// Response time and error rate for the last 24 hours, from the page loads and server errors this server recorded.
export function Monitoring_charts({ trend }: { trend: hourly_bucket[] }) {
    const loads = trend.reduce((sum, bucket) => sum + bucket.requests, 0);
    const errors = trend.reduce((sum, bucket) => sum + bucket.errors, 0);
    const weighted_ms = trend.reduce((sum, bucket) => sum + (bucket.average_ms ?? 0) * bucket.requests, 0);

    return (
        <>
            <Trend_chart
                id="response-time"
                title="Response time"
                summary={loads ? `Avg ${Math.round(weighted_ms / loads)} ms` : "No data"}
                format={(ms) => `${ms} ms`}
                points={trend.map((bucket) => ({
                    key: String(bucket.start),
                    label: hour_format.format(bucket.start),
                    value: bucket.average_ms,
                    is_alert: bucket.average_ms !== null && bucket.average_ms > slow_response_ms,
                }))}
            />
            <Trend_chart
                id="error-rate"
                title="Error rate"
                summary={loads ? `${((errors / loads) * 100).toFixed(1)}% of ${loads} page loads` : "No data"}
                format={(pct) => `${pct.toFixed(1)}%`}
                points={trend.map((bucket) => ({
                    key: String(bucket.start),
                    label: hour_format.format(bucket.start),
                    value: bucket.error_rate_pct,
                    is_alert: (bucket.error_rate_pct ?? 0) > 0,
                }))}
            />
        </>
    );
}
