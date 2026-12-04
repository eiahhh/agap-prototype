"use client";

import Form from "next/form";
import Image from "next/image";
import { useRef } from "react";
import type { user_filter } from "@/lib/admin/user_list";
import { admin_input_class, admin_select_class } from "./admin_styles";

type option = { value: string; label: string };

// Search plus role and status filters. Choosing a filter applies it right away; search applies on Enter.
// The filter lives in the URL, so a filtered view can be bookmarked.
export function User_filters({
    filter,
    role_options,
    status_options,
}: {
    filter: user_filter;
    role_options: option[];
    status_options: option[];
}) {
    const form = useRef<HTMLFormElement>(null);
    const submit = () => form.current?.requestSubmit();

    return (
        <Form
            ref={form}
            action="/dashboard/users"
            role="search"
            aria-label="Filter users"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_180px_160px]"
        >
            <div className="relative">
                <label htmlFor="q" className="sr-only">
                    Search users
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
                    placeholder="Search by name or email..."
                    className={`${admin_input_class} pl-[38px]`}
                />
            </div>
            <div>
                <label htmlFor="role" className="sr-only">
                    Filter by role
                </label>
                <select id="role" name="role" defaultValue={filter.role ?? ""} onChange={submit} className={admin_select_class}>
                    <option value="">All roles</option>
                    {role_options.map((role) => (
                        <option key={role.value} value={role.value}>
                            {role.label}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="status" className="sr-only">
                    Filter by status
                </label>
                <select id="status" name="status" defaultValue={filter.status ?? ""} onChange={submit} className={admin_select_class}>
                    <option value="">All statuses</option>
                    {status_options.map((status) => (
                        <option key={status.value} value={status.value}>
                            {status.label}
                        </option>
                    ))}
                </select>
            </div>
            <button type="submit" className="sr-only">
                Apply filters
            </button>
        </Form>
    );
}
