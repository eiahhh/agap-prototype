import { beforeEach, describe, expect, it } from "vitest";
import { clear_system_activity, list_recent_activity } from "@/lib/admin/system_activity";
import {
    approve_user,
    create_user_account,
    deactivate_user,
    generate_temporary_password,
    reactivate_user,
    reset_user_password,
    update_user_account,
} from "@/lib/admin/user_management";
import { find_user_by_credentials, find_user_by_id, reset_users, type user_details } from "@/lib/auth/demo_users";
import { find_session_user } from "@/lib/auth/session_user";
import {
    clear_password_reset_requests,
    list_password_reset_requests,
    submit_password_reset_request,
} from "@/lib/auth/password_reset_requests";

const new_user: user_details = {
    name: "Ana Reyes",
    email: "Ana.Reyes@cdrrmo.gov.ph",
    role: "it_staff",
    employee_id: "",
};

function invite(details: user_details = new_user) {
    const result = create_user_account(details, "u_admin");
    if (!result.ok) throw new Error(`invite failed: ${result.error}`);
    return result.value;
}

function details_of(user_id: string): user_details {
    const { name, email, role, employee_id } = find_user_by_id(user_id)!;
    return { name, email, role, employee_id };
}

beforeEach(() => {
    reset_users();
    clear_system_activity();
    clear_password_reset_requests();
});

describe("create_user_account", () => {
    it("invites a pending account with a lowercased email and a temporary password", () => {
        const { user, temporary_password } = invite();

        expect(user).toMatchObject({ name: "Ana Reyes", email: "ana.reyes@cdrrmo.gov.ph", status: "pending" });
        expect(temporary_password).toMatch(/^.{12}$/);
        expect(list_recent_activity(1)[0]).toMatchObject({ kind: "user_created", actor: "System Administrator", detail: "Ana Reyes" });
    });

    it("can't sign in until approved", () => {
        const { user, temporary_password } = invite();
        expect(find_user_by_credentials("ana.reyes@cdrrmo.gov.ph", temporary_password)).toBeNull();

        expect(approve_user(user.id, "u_admin").ok).toBe(true);
        expect(find_user_by_credentials("ana.reyes@cdrrmo.gov.ph", temporary_password)?.id).toBe(user.id);
        expect(list_recent_activity(1)[0]).toMatchObject({ kind: "user_approved", detail: "Ana Reyes" });
    });

    it("refuses an email that is already in use", () => {
        expect(create_user_account({ ...new_user, email: "IT@cdrrmo.gov.ph" }, "u_admin")).toEqual({ ok: false, error: "email_taken" });
    });
});

describe("approve_user", () => {
    it("only approves pending accounts", () => {
        expect(approve_user("u_it", "u_admin")).toEqual({ ok: false, error: "no_change" });
        expect(approve_user("u_missing", "u_admin")).toEqual({ ok: false, error: "not_found" });
    });
});

describe("update_user_account", () => {
    it("changes the details", () => {
        const result = update_user_account("u_it", { ...details_of("u_it"), name: "IT Lead", role: "cdrrmo" }, "u_admin");

        expect(result.ok).toBe(true);
        expect(find_user_by_id("u_it")).toMatchObject({ name: "IT Lead", role: "cdrrmo" });
    });

    it("keeps the same email without calling it taken", () => {
        expect(update_user_account("u_it", details_of("u_it"), "u_admin").ok).toBe(true);
    });

    it("refuses another account's email", () => {
        const result = update_user_account("u_it", { ...details_of("u_it"), email: "admin@cdrrmo.gov.ph" }, "u_admin");
        expect(result).toEqual({ ok: false, error: "email_taken" });
    });

    it("doesn't let admins change their own role", () => {
        const result = update_user_account("u_admin", { ...details_of("u_admin"), role: "cdrrmo" }, "u_admin");
        expect(result).toEqual({ ok: false, error: "own_account" });
    });

    it("lets admins edit their own name", () => {
        expect(update_user_account("u_admin", { ...details_of("u_admin"), name: "Portal Admin" }, "u_admin").ok).toBe(true);
    });

    it("keeps at least one active Super Admin", () => {
        const { user: second } = invite({ ...new_user, role: "super_admin" });
        approve_user(second.id, "u_admin");

        expect(update_user_account("u_admin", { ...details_of("u_admin"), role: "cdrrmo" }, second.id).ok).toBe(true);
        expect(update_user_account(second.id, { ...details_of(second.id), role: "cdrrmo" }, "u_it")).toEqual({
            ok: false,
            error: "last_super_admin",
        });
    });

    it("reports a missing account", () => {
        expect(update_user_account("u_missing", details_of("u_it"), "u_admin")).toEqual({ ok: false, error: "not_found" });
    });
});

describe("deactivate_user and reactivate_user", () => {
    it("blocks sign-in and open sessions until reactivated", () => {
        expect(deactivate_user("u_it", "u_admin").ok).toBe(true);

        expect(find_user_by_credentials("it@cdrrmo.gov.ph", "ItStaff@2026")).toBeNull();
        expect(find_session_user({ user_id: "u_it", role: "it_staff", expires_at: Date.now() + 60_000 })).toBeNull();

        expect(reactivate_user("u_it", "u_admin").ok).toBe(true);
        expect(find_user_by_credentials("it@cdrrmo.gov.ph", "ItStaff@2026")).not.toBeNull();
        expect(list_recent_activity(2).map((entry) => entry.kind)).toEqual(["user_reactivated", "user_deactivated"]);
    });

    it("doesn't let admins deactivate themselves", () => {
        expect(deactivate_user("u_admin", "u_admin")).toEqual({ ok: false, error: "own_account" });
    });

    it("never deactivates the last active Super Admin", () => {
        expect(deactivate_user("u_admin", "u_it")).toEqual({ ok: false, error: "last_super_admin" });
    });

    it("reports accounts already in that state", () => {
        expect(reactivate_user("u_it", "u_admin")).toEqual({ ok: false, error: "no_change" });
        deactivate_user("u_it", "u_admin");
        expect(deactivate_user("u_it", "u_admin")).toEqual({ ok: false, error: "no_change" });
    });
});

describe("reset_user_password", () => {
    it("sets a temporary password, clears waiting reset requests, and logs it", () => {
        submit_password_reset_request({ email: "it@cdrrmo.gov.ph", employee_id: "CDRRMO-0004" });

        const result = reset_user_password("u_it", "u_admin");
        if (!result.ok) throw new Error("reset failed");

        expect(find_user_by_credentials("it@cdrrmo.gov.ph", "ItStaff@2026")).toBeNull();
        expect(find_user_by_credentials("it@cdrrmo.gov.ph", result.value)?.id).toBe("u_it");
        expect(list_password_reset_requests()).toHaveLength(0);
        expect(list_recent_activity(1)[0]).toMatchObject({ kind: "password_reset", detail: "IT Staff" });
    });

    it("makes 12-character passwords without look-alike characters", () => {
        const password = generate_temporary_password();
        expect(password).toMatch(/^[A-HJ-NP-Za-km-z2-9]{12}$/);
        expect(generate_temporary_password()).not.toBe(password);
    });
});
