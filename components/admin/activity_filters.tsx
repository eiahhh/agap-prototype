"use client";

import Form from "next/form";
import Image from "next/image";
import { useRef } from "react";
import type { activity_filter } from "@/lib/admin/activity_feed";
import { admin_input_class, admin_select_class } from "./admin_styles";

// Search, user and date filters for the activity feed. Choosing a user or date applies right away;
// search applies on Enter. The category chips sit beside this form and keep these values.
export function Activity_filters({ filter, actors }: { filter: activity_filter; actors: string[] }) {
    const form = useRef<HTMLFormElement>(null);
    const submit = () => form.current?.requestSubmit();

    return (
        <Form
            ref={form}
            action="/dashboard/activity"
            role="search"
            aria-label="Filter activity"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_200px_150px]"
        >
            {filter.category && <input type="hidden" name="category" value={filter.category} />}
            <div className="relative">
                <label htmlFor="q" className="sr-only">
                    Search activity
                </label>
                <Image src="/users/icon_search.svg" alt="" width={18} height={18} className="pointer-events-none absolute left-3 top-[11px]" />
                <input
                    id="q"
                    name="q"
                    type="search"
                    defaultValue={filter.q}
                    placeholder="Search activity or person..."
                    className={`${admin_input_class} pl-[38px]`}
                />
            </div>
            <div>
                <label htmlFor="actor" className="sr-only">
                    Filter by user
                </label>
                <select id="actor" name="actor" defaultValue={filter.actor ?? ""} onChange={submit} className={admin_select_class}>
                    <option value="">All users</option>
                    {actors.map((actor) => (
                        <option key={actor} value={actor}>
                            {actor}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="date" className="sr-only">
                    Filter by date
                </label>
                <input id="date" name="date" type="date" defaultValue={filter.date ?? ""} onChange={submit} className={admin_input_class} />
            </div>
            <button type="submit" className="sr-only">
                Apply filters
            </button>
        </Form>
    );
}
