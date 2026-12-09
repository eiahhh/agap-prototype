// Roles and account types. No server imports, so browser components can use it too.

export const user_roles = ["cdrrmo", "super_admin", "it_staff"] as const;

export type user_role = (typeof user_roles)[number];

export function is_user_role(value: unknown): value is user_role {
    return typeof value === "string" && (user_roles as readonly string[]).includes(value);
}

export const user_statuses = ["active", "pending", "deactivated"] as const;
export type user_status = (typeof user_statuses)[number];

export type demo_user = {
    id: string;
    email: string;
    name: string;
    role: user_role;
    employee_id: string; // may be empty for invited accounts
    status: user_status; // only active accounts can sign in; pending ones wait for a Super Admin's approval
    created_at: number;
    last_signed_in_at?: number;
};

export const role_labels: Record<user_role, string> = {
    cdrrmo: "CDRRMO Personnel",
    super_admin: "Super Administrator",
    it_staff: "IT Staff",
};
