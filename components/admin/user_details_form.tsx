"use client";

import { useActionState } from "react";
import { update_user_action } from "@/app/dashboard/users/actions";
import type { user_field, user_form_state, user_form_values } from "@/lib/admin/user_form";
import {
    admin_error_border_class,
    admin_error_class,
    admin_input_class,
    admin_label_class,
    admin_primary_button_class,
    admin_select_class,
} from "./admin_styles";

type role_option = { value: string; label: string };

const initial_state: user_form_state = {};

// Edits an account's name, email, role and employee ID.
export function User_details_form({
    user_id,
    initial_values,
    role_options,
}: {
    user_id: string;
    initial_values: user_form_values;
    role_options: role_option[];
}) {
    const [state, form_action, is_saving] = useActionState(update_user_action.bind(null, user_id), initial_state);
    const errors = state.field_errors ?? {};
    const values = state.values ?? initial_values;

    function field_props(field: user_field) {
        return {
            id: field,
            name: field,
            "aria-invalid": errors[field] ? true : undefined,
            "aria-describedby": errors[field] ? `${field}-error` : undefined,
        } as const;
    }

    function error_for(field: user_field) {
        return (
            errors[field] && (
                <p id={`${field}-error`} className={admin_error_class}>
                    {errors[field]}
                </p>
            )
        );
    }

    return (
        // Keyed on the saved values so the fields reset to what the server stored after each save.
        <form key={JSON.stringify(values)} action={form_action} noValidate aria-label="Account details" className="flex flex-col gap-3.5">
            {state.form_error && (
                <p role="alert" className="rounded-[10px] bg-agap-danger-soft p-3 text-[11px] text-agap-danger">
                    {state.form_error}
                </p>
            )}
            {state.is_saved && (
                <p role="status" className="rounded-[10px] bg-agap-50 p-3 text-[11px] font-semibold text-agap-700">
                    Changes saved.
                </p>
            )}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                    <label htmlFor="name" className={`block ${admin_label_class}`}>
                        Full name
                    </label>
                    <input
                        type="text"
                        autoComplete="off"
                        defaultValue={values.name}
                        {...field_props("name")}
                        className={`mt-1.5 ${admin_input_class} ${errors.name ? admin_error_border_class : ""}`}
                    />
                    {error_for("name")}
                </div>
                <div>
                    <label htmlFor="email" className={`block ${admin_label_class}`}>
                        Email address
                    </label>
                    <input
                        type="email"
                        autoComplete="off"
                        defaultValue={values.email}
                        {...field_props("email")}
                        className={`mt-1.5 ${admin_input_class} ${errors.email ? admin_error_border_class : ""}`}
                    />
                    {error_for("email")}
                </div>
                <div>
                    <label htmlFor="role" className={`block ${admin_label_class}`}>
                        Role
                    </label>
                    <select
                        defaultValue={values.role}
                        {...field_props("role")}
                        className={`mt-1.5 ${admin_select_class} ${errors.role ? admin_error_border_class : ""}`}
                    >
                        {role_options.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                    {error_for("role")}
                </div>
                <div>
                    <label htmlFor="employee_id" className={`block ${admin_label_class}`}>
                        Employee ID (optional)
                    </label>
                    <input
                        type="text"
                        placeholder="CDRRMO-0000"
                        autoComplete="off"
                        defaultValue={values.employee_id}
                        {...field_props("employee_id")}
                        className={`mt-1.5 ${admin_input_class} ${errors.employee_id ? admin_error_border_class : ""}`}
                    />
                    {error_for("employee_id")}
                </div>
            </div>
            <div className="flex justify-end pt-1.5">
                <button type="submit" disabled={is_saving} className={admin_primary_button_class}>
                    {is_saving ? "Saving…" : "Save changes"}
                </button>
            </div>
        </form>
    );
}
