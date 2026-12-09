"use client";

import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { admin_input_class } from "@/components/admin/admin_styles";
import { security_logs_href, security_severities, security_severity_labels, type security_log_filter } from "@/lib/it/security_log_filter";

// Search and severity chips from the Figma "IT - SECURITY LOGS" frame, plus a From–To date range
// (Manila time) the frame doesn't have yet. Search applies on Enter, the dates as soon as they
// change, and each chip keeps the rest. Everything lives in the URL.
export function Security_log_filters({ filter }: { filter: security_log_filter }) {
    const form = useRef<HTMLFormElement>(null);
    const submit = () => form.current?.requestSubmit();

    const chip = (severity: security_log_filter["severity"], label: string) => {
        const is_active = filter.severity === severity;
        return (
            <Link
                key={label}
                href={security_logs_href({ ...filter, severity, page: 1 })}
                aria-current={is_active ? "page" : undefined}
                className={`rounded-full border-[0.8px] px-3 py-[7px] text-center text-[10px] font-medium leading-[15px] transition ${
                    is_active ? "border-agap-700 bg-agap-700 text-white" : "border-agap-line bg-white text-agap-muted hover:border-agap-500"
                }`}
            >
                {label}
            </Link>
        );
    };

    return (
        <div className="grid grid-cols-1 items-center gap-2.5 xl:grid-cols-[minmax(0,1fr)_auto]">
            <Form
                ref={form}
                action="/dashboard/security"
                role="search"
                aria-label="Search security events"
                className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
                {filter.severity && <input type="hidden" name="severity" value={filter.severity} />}
                <div className="relative">
                    <label htmlFor="security-q" className="sr-only">
                        Search event or account
                    </label>
                    <Image src="/users/icon_search.svg" alt="" width={18} height={18} className="pointer-events-none absolute left-3 top-[11px]" />
                    <input
                        id="security-q"
                        name="q"
                        type="search"
                        defaultValue={filter.q}
                        placeholder="Search event or account..."
                        className={`${admin_input_class} h-[40.5px] pl-[38px]`}
                    />
                </div>
                <label className="flex items-center gap-2 text-[10px] leading-[15px] text-agap-muted">
                    From
                    <input
                        name="from"
                        type="date"
                        defaultValue={filter.from ?? ""}
                        max={filter.to ?? undefined}
                        onChange={submit}
                        className={`${admin_input_class} h-[40.5px] w-[136px]`}
                    />
                </label>
                <label className="flex items-center gap-2 text-[10px] leading-[15px] text-agap-muted">
                    To
                    <input
                        name="to"
                        type="date"
                        defaultValue={filter.to ?? ""}
                        min={filter.from ?? undefined}
                        onChange={submit}
                        className={`${admin_input_class} h-[40.5px] w-[136px]`}
                    />
                </label>
            </Form>
            <nav aria-label="Filter by severity" className="flex flex-wrap gap-1.5">
                {chip(null, "All")}
                {security_severities.map((severity) => chip(severity, security_severity_labels[severity]))}
            </nav>
        </div>
    );
}
