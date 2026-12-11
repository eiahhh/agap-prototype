import { describe, expect, it } from "vitest";
import { active_href, page_title, role_menus } from "@/components/dashboard/nav_items";

describe("dashboard sidebar", () => {
    const cdrrmo = role_menus.cdrrmo;

    it("lights Dashboard only on the dashboard itself", () => {
        expect(active_href("/dashboard", cdrrmo)).toBe("/dashboard");
        expect(active_href("/dashboard/weather", cdrrmo)).toBe("/dashboard/weather");
    });

    it("keeps the section lit on pages inside it", () => {
        expect(active_href("/dashboard/advisories/abc/edit", cdrrmo)).toBe("/dashboard/announcements");
        expect(active_href("/dashboard/requests", role_menus.super_admin)).toBe("/dashboard/users");
        expect(active_href("/dashboard/activity/42", role_menus.super_admin)).toBe("/dashboard/activity");
    });

    it("lights nothing for a page outside the role's menu", () => {
        expect(active_href("/dashboard/monitoring", cdrrmo)).toBeNull();
    });

    it("names the current page in the header", () => {
        expect(page_title("/dashboard", cdrrmo)).toBe("Dashboard");
        expect(page_title("/dashboard/reviews", cdrrmo)).toBe("Review & Approval");
        expect(page_title("/dashboard/advisories/new", cdrrmo)).toBe("Announcements");
        expect(page_title("/dashboard/requests", role_menus.super_admin)).toBe("Account Requests");
    });

    it("gives every role the Figma menu order", () => {
        expect(role_menus.super_admin.map((i) => i.label)).toEqual([
            "Dashboard",
            "User Management",
            "Roles & Permissions",
            "Historical Records",
            "System Activity",
        ]);
        expect(role_menus.it_staff.map((i) => i.label)).toEqual([
            "Dashboard",
            "System Monitoring",
            "User Logs",
            "Security Logs",
            "User Access",
            "Maintenance",
        ]);
    });
});
