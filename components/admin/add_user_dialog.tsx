"use client";

import Image from "next/image";
import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import { create_user_action } from "@/app/dashboard/users/actions";
import type { user_field, user_form_state } from "@/lib/admin/user_form";
import {
    admin_error_border_class,
    admin_error_class,
    admin_input_class,
    admin_label_class,
    admin_outline_button_class,
    admin_primary_button_class,
    admin_select_class,
} from "./admin_styles";
import { Modal } from "./modal";
import { Toast } from "./toast";

type role_option = { value: string; label: string };

const initial_state: user_form_state = {};

// "Add user" button and its dialog. No email service exists yet, so after the invitation is created
// the dialog shows the temporary password once for the admin to pass on.
export function Add_user_dialog({ role_options }: { role_options: role_option[] }) {
    const [is_open, set_is_open] = useState(false);
    const [form_key, set_form_key] = useState(0);
    const [toast, set_toast] = useState<string | null>(null);
    // Held until the dialog closes: a toast opened now would sit under the dialog's backdrop.
    const [created_message, set_created_message] = useState<string | null>(null);

    function close() {
        set_is_open(false);
        set_form_key((key) => key + 1); // next open starts with an empty form
        if (created_message) set_toast(created_message);
        set_created_message(null);
    }

    return (
        <>
            <button type="button" onClick={() => set_is_open(true)} className={admin_primary_button_class}>
                <Image src="/users/icon_add_user.svg" alt="" width={18} height={18} />
                Add user
            </button>
            <Modal is_open={is_open} on_close={close} labelled_by="add-user-heading">
                <Add_user_form key={form_key} role_options={role_options} on_cancel={close} on_created={set_created_message} />
            </Modal>
            {toast && <Toast message={toast} on_dismiss={() => set_toast(null)} />}
        </>
    );
}

function Add_user_form({
    role_options,
    on_cancel,
    on_created,
}: {
    role_options: role_option[];
    on_cancel: () => void;
    on_created: (message: string) => void;
}) {
    const [state, form_action, is_saving] = useActionState(create_user_action, initial_state);
    const errors = state.field_errors ?? {};
    const values = state.values;

    // Submitted by hand rather than with <form action>: React resets an action form after every
    // submission, which threw away the chosen role when the server sent back a validation error.
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form_data = new FormData(event.currentTarget);
        startTransition(() => form_action(form_data));
    }

    useEffect(() => {
        if (state.created) on_created(`Invitation created for ${state.created.email}.`);
    }, [state.created, on_created]);

    if (state.created) {
        return (
            <div>
                <h2 id="add-user-heading" className="text-lg leading-[23.4px] text-agap-ink">
                    Invitation created
                </h2>
                <p className="pt-1.5 text-[11px] leading-[17.6px] text-agap-muted">
                    {state.created.name} appears as pending until you approve the account. Share this temporary password with them
                    privately. It is shown only once.
                </p>
                <p className="mt-[18px] select-all rounded-[10px] border-[0.8px] border-agap-line bg-agap-field px-3 py-[11px] font-mono text-sm font-semibold tracking-[1px] text-agap-ink">
                    {state.created.temporary_password}
                </p>
                <div className="flex justify-end pt-5">
                    <button type="button" onClick={on_cancel} className={admin_primary_button_class}>
                        Done
                    </button>
                </div>
            </div>
        );
    }

    function field_props(field: user_field) {
        return {
            id: `add-${field}`,
            name: field,
            "aria-invalid": errors[field] ? true : undefined,
            "aria-describedby": errors[field] ? `add-${field}-error` : undefined,
        } as const;
    }

    function error_for(field: user_field) {
        return (
            errors[field] && (
                <p id={`add-${field}-error`} className={admin_error_class}>
                    {errors[field]}
                </p>
            )
        );
    }

    return (
        <form onSubmit={submit} noValidate aria-labelledby="add-user-heading">
            <h2 id="add-user-heading" className="text-lg leading-[23.4px] text-agap-ink">
                Add user
            </h2>
            <p className="pt-1.5 text-[11px] leading-[17.6px] text-agap-muted">
                The user appears as pending until you approve the account.
            </p>

            <div className="flex flex-col gap-3.5 pt-[18px]">
                <div>
                    <label htmlFor="add-name" className={`block ${admin_label_class}`}>
                        Full name
                    </label>
                    <input
                        type="text"
                        placeholder="Full name"
                        autoComplete="off"
                        defaultValue={values?.name}
                        {...field_props("name")}
                        className={`mt-1.5 ${admin_input_class} ${errors.name ? admin_error_border_class : ""}`}
                    />
                    {error_for("name")}
                </div>
                <div>
                    <label htmlFor="add-email" className={`block ${admin_label_class}`}>
                        Email address
                    </label>
                    <input
                        type="email"
                        placeholder="name@cdrrmo.gov.ph"
                        autoComplete="off"
                        defaultValue={values?.email}
                        {...field_props("email")}
                        className={`mt-1.5 ${admin_input_class} ${errors.email ? admin_error_border_class : ""}`}
                    />
                    {error_for("email")}
                </div>
                <div>
                    <label htmlFor="add-role" className={`block ${admin_label_class}`}>
                        Role
                    </label>
                    <select
                        defaultValue={values?.role ?? ""}
                        {...field_props("role")}
                        className={`mt-1.5 ${admin_select_class} ${errors.role ? admin_error_border_class : ""}`}
                    >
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
            </div>

            <div className="flex justify-end gap-2.5 pt-5">
                <button type="button" onClick={on_cancel} className={admin_outline_button_class}>
                    Cancel
                </button>
                <button type="submit" disabled={is_saving} className={admin_primary_button_class}>
                    {is_saving ? "Sending…" : "Send invitation"}
                </button>
            </div>
        </form>
    );
}
