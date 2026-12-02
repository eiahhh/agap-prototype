"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { create_user_action, update_user_action } from "@/app/dashboard/users/actions";
import {
    error_border_class,
    error_text_class,
    input_field_class,
    label_class,
    primary_button_class,
} from "@/components/auth/form_styles";
import { submit_without_reset } from "@/components/auth/submit_without_reset";
import type { user_field, user_form_state, user_form_values } from "@/lib/admin/user_form";

type role_option = { value: string; label: string };

const initial_state: user_form_state = {};

export const empty_user_values: user_form_values = { name: "", email: "", role: "", employee_id: "" };

// Without a user_id the form creates an account (with a starting password); with one it edits that account's details.
export function User_form({
    user_id,
    initial_values = empty_user_values,
    role_options,
}: {
    user_id?: string;
    initial_values?: user_form_values;
    role_options: role_option[];
}) {
    const is_new = user_id === undefined;
    const [state, form_action, is_saving] = useActionState(
        is_new ? create_user_action : update_user_action.bind(null, user_id),
        initial_state,
    );
    const [values, set_values] = useState(initial_values);
    const [passwords, set_passwords] = useState({ password: "", confirm_password: "" });
    const errors = state.field_errors ?? {};

    function update(field: keyof user_form_values) {
        return (event: { target: { value: string } }) => set_values((current) => ({ ...current, [field]: event.target.value }));
    }

    function update_password(field: "password" | "confirm_password") {
        return (event: { target: { value: string } }) => set_passwords((current) => ({ ...current, [field]: event.target.value }));
    }

    function field_props(field: user_field) {
        return {
            id: field,
            name: field,
            "aria-invalid": errors[field] ? true : undefined,
            "aria-describedby": errors[field] ? `${field}-error` : undefined,
            className: `mt-1.5 ${input_field_class} ${errors[field] ? error_border_class : ""}`,
        } as const;
    }

    function error_for(field: user_field) {
        return (
            errors[field] && (
                <p id={`${field}-error`} className={error_text_class}>
                    {errors[field]}
                </p>
            )
        );
    }

    return (
        <form
            action={form_action}
            onSubmit={submit_without_reset(form_action)}
            noValidate
            aria-label={is_new ? "New user" : "Account details"}
            className="flex flex-col gap-4 rounded-[10px] border-[0.8px] border-agap-line bg-agap-field p-6"
        >
            {state.form_error && (
                <p role="alert" className="rounded-[10px] bg-red-50 p-3 text-xs text-red-800">
                    {state.form_error}
                </p>
            )}
            {state.is_saved && (
                <p role="status" className="rounded-[10px] bg-agap-100 p-3 text-xs text-agap-900">
                    Changes saved.
                </p>
            )}

            <div>
                <label htmlFor="name" className={`block ${label_class}`}>
                    Full name
                </label>
                <input type="text" autoComplete="off" value={values.name} onChange={update("name")} {...field_props("name")} />
                {error_for("name")}
            </div>

            <div>
                <label htmlFor="email" className={`block ${label_class}`}>
                    Email
                </label>
                <input type="email" autoComplete="off" value={values.email} onChange={update("email")} {...field_props("email")} />
                {error_for("email")}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-3.5">
                <div>
                    <label htmlFor="role" className={`block ${label_class}`}>
                        Role
                    </label>
                    <select value={values.role} onChange={update("role")} {...field_props("role")}>
                        <option value="" disabled>
                            Select a role
                        </option>
                        {role_options.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {error_for("role")}
                </div>
                <div>
                    <label htmlFor="employee_id" className={`block ${label_class}`}>
                        Employee ID
                    </label>
                    <input
                        type="text"
                        placeholder="CDRRMO-0000"
                        autoComplete="off"
                        value={values.employee_id}
                        onChange={update("employee_id")}
                        {...field_props("employee_id")}
                    />
                    {error_for("employee_id")}
                </div>
            </div>

            {is_new && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-3.5">
                    <div>
                        <label htmlFor="password" className={`block ${label_class}`}>
                            Starting password
                        </label>
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={passwords.password}
                            onChange={update_password("password")}
                            {...field_props("password")}
                        />
                        {error_for("password") ?? (
                            <p className="mt-1.5 text-[11px] leading-[16.5px] text-agap-muted">At least 8 characters.</p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="confirm_password" className={`block ${label_class}`}>
                            Confirm password
                        </label>
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={passwords.confirm_password}
                            onChange={update_password("confirm_password")}
                            {...field_props("confirm_password")}
                        />
                        {error_for("confirm_password")}
                    </div>
                </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
                <Link
                    href="/dashboard/users"
                    className="flex h-10 items-center rounded-[10px] border-[0.8px] border-agap-line bg-white px-4 text-xs font-semibold text-agap-ink transition hover:border-agap-700"
                >
                    {is_new ? "Cancel" : "Back to users"}
                </Link>
                <button type="submit" disabled={is_saving} className={`h-10 text-xs ${primary_button_class}`}>
                    {is_saving ? "Saving…" : is_new ? "Create account" : "Save changes"}
                </button>
            </div>
        </form>
    );
}
