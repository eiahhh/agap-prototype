import { beforeEach, describe, expect, it } from "vitest";
import {
    all_permissions,
    default_permissions,
    get_permissions,
    has_permission,
    is_locked,
    reset_permissions,
    roles_with,
    save_permissions,
} from "@/lib/auth/permissions";
import { allowed_roles_for, permission_for } from "@/lib/auth/route_access";

beforeEach(() => {
    reset_permissions();
});

describe("permission matrix", () => {
    it("starts from the Figma defaults: 5, 6 and 4 of 10 permissions", () => {
        expect(all_permissions).toHaveLength(10);
        expect(get_permissions()).toEqual(default_permissions);
        expect(get_permissions().cdrrmo).toHaveLength(5);
        expect(get_permissions().super_admin).toHaveLength(6);
        expect(get_permissions().it_staff).toHaveLength(4);
    });

    it("saves changes and answers from the saved matrix", () => {
        save_permissions({ ...default_permissions, it_staff: [...default_permissions.it_staff, "records.export"] });

        expect(has_permission("it_staff", "records.export")).toBe(true);
        expect(roles_with("records.export")).toEqual(["cdrrmo", "super_admin", "it_staff"]);
    });

    it("keeps user and role management on for the Super Admin", () => {
        const saved = save_permissions({ ...default_permissions, super_admin: [] });

        expect(saved.super_admin).toEqual(["users.manage", "roles.manage"]);
        expect(is_locked("super_admin", "roles.manage")).toBe(true);
        expect(is_locked("cdrrmo", "roles.manage")).toBe(false);
    });

    it("drops unknown permissions and keeps a stable order", () => {
        const saved = save_permissions({ ...default_permissions, cdrrmo: ["records.export", "delete.everything", "weather.view"] });
        expect(saved.cdrrmo).toEqual(["weather.view", "records.export"]);
    });

    it("hands out copies, so callers can't change the saved matrix by accident", () => {
        const copy = get_permissions() as unknown as { cdrrmo: string[] };
        copy.cdrrmo.length = 0;
        expect(has_permission("cdrrmo", "announcements.draft")).toBe(true);
    });
});

describe("route access follows the saved permissions", () => {
    it("maps each route to the permission it needs", () => {
        expect(permission_for("/dashboard")).toBeNull();
        expect(permission_for("/dashboard/advisories/new")).toBe("announcements.draft");
        expect(permission_for("/dashboard/reviews")).toBe("announcements.review");
        expect(permission_for("/dashboard/roles")).toBe("roles.manage");
        expect(permission_for("/login")).toBeUndefined();
    });

    it("opens and closes routes as permissions change", () => {
        expect(allowed_roles_for("/dashboard/weather")).toEqual(["cdrrmo", "super_admin", "it_staff"]);
        expect(allowed_roles_for("/dashboard/records")).toEqual(["cdrrmo", "super_admin"]);

        save_permissions({ ...default_permissions, it_staff: ["records.export"], super_admin: [] });

        expect(allowed_roles_for("/dashboard/weather")).toEqual(["cdrrmo"]);
        expect(allowed_roles_for("/dashboard/records")).toEqual(["cdrrmo", "it_staff"]);
        expect(allowed_roles_for("/dashboard/users")).toEqual(["super_admin"]);
    });
});
