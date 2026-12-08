// The browser-safe half of the security logs: severity names and filter URLs. The filter form is a
// client component, so this file must not import server data.

// Severities from the Figma "IT - SECURITY LOGS" filter chips.
export const security_severities = ["critical", "warning", "info", "success"] as const;
export type security_severity = (typeof security_severities)[number];

export const security_severity_labels: Record<security_severity, string> = {
    critical: "Critical",
    warning: "Warning",
    info: "Info",
    success: "Success",
};

export type security_log_filter = {
    severity: security_severity | null;
    q: string; // matches the event, account or (masked) IP address
    from: string | null; // YYYY-MM-DD, Manila, inclusive
    to: string | null; // YYYY-MM-DD, Manila, inclusive
    page: number;
};

export function security_logs_href(filter: Omit<security_log_filter, "page"> & { page?: number }): string {
    const params = new URLSearchParams();
    if (filter.q) params.set("q", filter.q);
    if (filter.severity) params.set("severity", filter.severity);
    if (filter.from) params.set("from", filter.from);
    if (filter.to) params.set("to", filter.to);
    if (filter.page && filter.page > 1) params.set("page", String(filter.page));
    const query = params.toString();
    return query ? `/dashboard/security?${query}` : "/dashboard/security";
}

export function is_security_filtered(filter: security_log_filter): boolean {
    return Boolean(filter.severity || filter.q || filter.from || filter.to);
}
