import { redirect } from "next/navigation";
import type { demo_user } from "./demo_users";
import { has_permission, type permission } from "./permissions";
import { get_session } from "./session";
import { find_session_user } from "./session_user";

// Returns the signed-in user, or sends the visitor to the login page when the session
// is missing, expired, tampered with, or its role doesn't match the account.
export async function require_user(): Promise<demo_user> {
    const user = await find_session_user(await get_session());
    if (!user) redirect("/login");
    return user;
}

// Sends anyone whose role lacks this permission to the unauthorized page.
// Permissions are set on the Roles & Permissions page.
export async function require_permission(key: permission): Promise<demo_user> {
    const user = await require_user();
    if (!(await has_permission(user.role, key))) redirect("/unauthorized");
    return user;
}
