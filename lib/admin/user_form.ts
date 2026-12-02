// Validation for the Super Admin's create and edit user forms.

import { is_user_role, role_labels, user_roles, type user_details } from "@/lib/auth/demo_users";

export type user_field = "name" | "email" | "role" | "employee_id" | "password" | "confirm_password";

export type user_form_values = Record<"name" | "email" | "role" | "employee_id", string>;

export type user_form_state = {
    field_errors?: Partial<Record<user_field, string>>;
    form_error?: string;
    // Echoed back so the form keeps what was typed. Passwords are never sent back.
    values?: user_form_values;
    is_saved?: boolean;
};

export const user_role_options = user_roles.map((role) => ({ value: role, label: role_labels[role] }));

const email_pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const employee_id_pattern = /^CDRRMO-\d{4}$/;
const name_max_length = 100;
const email_max_length = 254;
const password_min_length = 8;
const password_max_length = 128;

type validation_result<T> = { input: T } | { field_errors: NonNullable<user_form_state["field_errors"]>; values: user_form_values };

function read_values(form_data: FormData): user_form_values {
    return {
        name: String(form_data.get("name") ?? "").trim().replace(/\s+/g, " "),
        email: String(form_data.get("email") ?? "").trim().toLowerCase(),
        role: String(form_data.get("role") ?? ""),
        employee_id: String(form_data.get("employee_id") ?? "").trim().toUpperCase(),
    };
}

function check_details(values: user_form_values): NonNullable<user_form_state["field_errors"]> {
    const field_errors: NonNullable<user_form_state["field_errors"]> = {};

    if (values.name.length < 2) field_errors.name = "Enter the full name.";
    else if (values.name.length > name_max_length) field_errors.name = "Use 100 characters or fewer.";

    if (!values.email) field_errors.email = "Enter an email address.";
    else if (values.email.length > email_max_length || !email_pattern.test(values.email)) field_errors.email = "Enter a valid email address.";

    if (!values.role) field_errors.role = "Select a role.";
    else if (!is_user_role(values.role)) field_errors.role = "Select a valid role.";

    if (!values.employee_id) field_errors.employee_id = "Enter the employee ID.";
    else if (!employee_id_pattern.test(values.employee_id)) field_errors.employee_id = "Use the format CDRRMO-0000.";

    return field_errors;
}

function to_details(values: user_form_values): user_details {
    return { name: values.name, email: values.email, role: values.role as user_details["role"], employee_id: values.employee_id };
}

export function validate_edit_user_form(form_data: FormData): validation_result<user_details> {
    const values = read_values(form_data);
    const field_errors = check_details(values);
    if (Object.keys(field_errors).length > 0) return { field_errors, values };
    return { input: to_details(values) };
}

export function validate_new_user_form(form_data: FormData): validation_result<user_details & { password: string }> {
    const values = read_values(form_data);
    const password = String(form_data.get("password") ?? "");
    const confirm_password = String(form_data.get("confirm_password") ?? "");
    const field_errors = check_details(values);

    if (!password) field_errors.password = "Enter a password.";
    else if (password.length < password_min_length) field_errors.password = "Use at least 8 characters.";
    else if (password.length > password_max_length) field_errors.password = "Use 128 characters or fewer.";

    if (!confirm_password) field_errors.confirm_password = "Re-enter the password.";
    else if (password && confirm_password !== password) field_errors.confirm_password = "Passwords do not match.";

    if (Object.keys(field_errors).length > 0) return { field_errors, values };
    return { input: { ...to_details(values), password } };
}
