// PROTOTYPE ONLY: demo accounts kept in server memory (plain-text passwords, lost on restart).
// Replace this module with a real user store / auth provider before production.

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
    password: string;
    name: string;
    role: user_role;
    employee_id: string; // may be empty for invited accounts
    status: user_status; // only active accounts can sign in; pending ones wait for a Super Admin's approval
    created_at: number;
    last_signed_in_at?: number;
};

export type user_details = Pick<demo_user, "name" | "email" | "role" | "employee_id">;

export const role_labels: Record<user_role, string> = {
    cdrrmo: "CDRRMO Personnel",
    super_admin: "Super Administrator",
    it_staff: "IT Staff",
};

const seed_created_at = Date.UTC(2026, 0, 5, 0, 0);

function seed_users(): demo_user[] {
    const account = (user: Omit<demo_user, "status" | "created_at">): demo_user => ({
        ...user,
        status: "active",
        created_at: seed_created_at,
    });
    return [
        account({ id: "u_cdrrmo", email: "cdrrmo@cdrrmo.gov.ph", password: "Cdrrmo@2026", name: "CDRRMO Officer", role: "cdrrmo", employee_id: "CDRRMO-0001" }),
        // A second CDRRMO account, so notices can be reviewed by someone other than their author.
        account({ id: "u_cdrrmo_head", email: "head@cdrrmo.gov.ph", password: "Head@2026", name: "CDRRMO Head", role: "cdrrmo", employee_id: "CDRRMO-0002" }),
        account({ id: "u_admin", email: "admin@cdrrmo.gov.ph", password: "Admin@2026", name: "System Administrator", role: "super_admin", employee_id: "CDRRMO-0003" }),
        account({ id: "u_it", email: "it@cdrrmo.gov.ph", password: "ItStaff@2026", name: "IT Staff", role: "it_staff", employee_id: "CDRRMO-0004" }),
    ];
}

// Kept on globalThis because the proxy and the pages can load separate copies of this module;
// a module-level array left the proxy blind to accounts added after start-up.
const global_store = globalThis as typeof globalThis & { __agap_demo_users?: demo_user[] };

function users(): demo_user[] {
    global_store.__agap_demo_users ??= seed_users();
    return global_store.__agap_demo_users;
}

export function list_users(): readonly demo_user[] {
    return users();
}

export function find_user_by_email(email: string): demo_user | null {
    const normalized_email = email.trim().toLowerCase();
    return users().find((candidate) => candidate.email === normalized_email) ?? null;
}

// Deactivated accounts never match, so they can't sign in.
export function find_user_by_credentials(email: string, password: string): demo_user | null {
    const user = find_user_by_email(email);
    return user && user.status === "active" && user.password === password ? user : null;
}

export function find_user_by_id(user_id: string): demo_user | null {
    return users().find((candidate) => candidate.id === user_id) ?? null;
}

// Low-level writes. Permission and safety rules (who may do what) live in lib/admin/user_management.ts.

// New accounts start as pending. Returns null when the email already belongs to an account.
export function add_user(details: user_details & { password: string }, now = Date.now()): demo_user | null {
    const email = details.email.trim().toLowerCase();
    if (find_user_by_email(email)) return null;

    const user: demo_user = {
        id: `u_${crypto.randomUUID()}`,
        email,
        password: details.password,
        name: details.name,
        role: details.role,
        employee_id: details.employee_id,
        status: "pending",
        created_at: now,
    };
    users().push(user);
    return user;
}

// Returns false when the email belongs to a different account.
export function change_user_details(user: demo_user, details: user_details): boolean {
    const email = details.email.trim().toLowerCase();
    const owner = find_user_by_email(email);
    if (owner && owner.id !== user.id) return false;

    Object.assign(user, { ...details, email });
    return true;
}

export function change_user_status(user: demo_user, status: user_status) {
    user.status = status;
}

export function change_user_password(user: demo_user, password: string) {
    user.password = password;
}

export function record_user_sign_in(user: demo_user, at = Date.now()) {
    user.last_signed_in_at = at;
}

// Used by a backup restore (lib/it/backups.ts): swaps in a saved copy of every account.
export function replace_users(saved: readonly demo_user[]) {
    users().splice(0, users().length, ...saved.map((user) => ({ ...user })));
}

// Test helper: back to the four demo accounts.
export function reset_users() {
    users().splice(0, users().length, ...seed_users());
}
