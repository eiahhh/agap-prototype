// The browser-safe half of the security logs: event and severity names and filter URLs. The filter
// form is a client component, so this file must not import server data.

export const security_events = ["failed_sign_in", "lockout", "password_reset", "unauthorized_access"] as const;
export type security_event = (typeof security_events)[number];

export const security_event_labels: Record<security_event, string> = {
    failed_sign_in: "Failed sign-in",
    lockout: "Account lockout",
    password_reset: "Password reset",
    unauthorized_access: "Unauthorized access",
};

export const security_severities = ["high", "medium", "low"] as const;
export type security_severity = (typeof security_severities)[number];

export const security_severity_labels: Record<security_severity, string> = {
    high: "High",
    medium: "Medium",
    low: "Low",
};

export type security_log_filter = {
    severity: security_severity | null;
    ip: string | null; // matches any part of the address
    from: string | null; // YYYY-MM-DD, Manila, inclusive
    to: string | null; // YYYY-MM-DD, Manila, inclusive
    page: number;
};

export function security_logs_href(filter: Omit<security_log_filter, "page"> & { page?: number }): string {
    const params = new URLSearchParams();
    if (filter.severity) params.set("severity", filter.severity);
    if (filter.ip) params.set("ip", filter.ip);
    if (filter.from) params.set("from", filter.from);
    if (filter.to) params.set("to", filter.to);
    if (filter.page && filter.page > 1) params.set("page", String(filter.page));
    const query = params.toString();
    return query ? `/dashboard/security?${query}` : "/dashboard/security";
}

export function is_security_filtered(filter: security_log_filter): boolean {
    return Boolean(filter.severity || filter.ip || filter.from || filter.to);
}
