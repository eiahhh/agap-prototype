"use client";

import Form from "next/form";
import Link from "next/link";
import { useRef } from "react";
import { admin_input_class, admin_label_class, admin_select_class } from "@/components/admin/admin_styles";
import { role_labels, user_roles } from "@/lib/auth/demo_users";
import { user_log_action_labels, user_log_actions, user_logs_href, type user_log_filter } from "@/lib/it/user_logs";

// User, role and date range filters for the user logs. Each applies as soon as it changes and is kept in the URL.
// The action chips sit below and keep these values.
export function User_log_filters({ filter, people }: { filter: user_log_filter; people: { key: string; label: string }[] }) {
    const form = useRef<HTMLFormElement>(null);
    const submit = () => form.current?.requestSubmit();

    return (
        <Form
            ref={form}
            action="/dashboard/logs"
            role="search"
            aria-label="Filter user logs"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_170px_150px_150px]"
        >
            {filter.action && <input type="hidden" name="action" value={filter.action} />}
            <div>
                <label htmlFor="log-user" className={admin_label_class}>
                    User
                </label>
                <select id="log-user" name="user" defaultValue={filter.user ?? ""} onChange={submit} className={admin_select_class}>
                    <option value="">All users</option>
                    {people.map((person) => (
                        <option key={person.key} value={person.key}>
                            {person.label}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="log-role" className={admin_label_class}>
                    Role
                </label>
                <select id="log-role" name="role" defaultValue={filter.role ?? ""} onChange={submit} className={admin_select_class}>
                    <option value="">All roles</option>
                    {user_roles.map((role) => (
                        <option key={role} value={role}>
                            {role_labels[role]}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="log-from" className={admin_label_class}>
                    From
                </label>
                <input id="log-from" name="from" type="date" defaultValue={filter.from ?? ""} max={filter.to ?? undefined} onChange={submit} className={admin_input_class} />
            </div>
            <div>
                <label htmlFor="log-to" className={admin_label_class}>
                    To
                </label>
                <input id="log-to" name="to" type="date" defaultValue={filter.to ?? ""} min={filter.from ?? undefined} onChange={submit} className={admin_input_class} />
            </div>
            <button type="submit" className="sr-only">
                Apply filters
            </button>
        </Form>
    );
}

export function Action_chips({ filter }: { filter: user_log_filter }) {
    const chip = (action: user_log_filter["action"], label: string) => {
        const is_active = filter.action === action;
        return (
            <Link
                key={label}
                href={user_logs_href({ ...filter, action, page: 1 })}
                aria-current={is_active ? "page" : undefined}
                className={`rounded-full border-[0.8px] px-[13px] py-[7px] text-[10px] font-semibold leading-[15px] transition ${
                    is_active ? "border-agap-700 bg-agap-700 text-white" : "border-agap-line bg-white text-agap-700 hover:border-agap-500"
                }`}
            >
                {label}
            </Link>
        );
    };
    return (
        <nav aria-label="Filter by action" className="flex flex-wrap gap-1.5">
            {chip(null, "All")}
            {user_log_actions.map((action) => chip(action, user_log_action_labels[action]))}
        </nav>
    );
}
