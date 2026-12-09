import { beforeEach, describe, expect, it } from "vitest";
import { describe_activity } from "@/lib/admin/activity_detail";
import { list_recent_activity, record_activity } from "@/lib/admin/system_activity";
import { deactivate_user } from "@/lib/admin/user_management";
import { default_permissions, save_permissions } from "@/lib/auth/permissions";
import { create_advisory, decide_review, reset_advisories, submit_for_review } from "@/lib/cdrrmo/advisories";

const now = Date.UTC(2026, 10, 26, 2, 0);

beforeEach(async () => {
    await reset_advisories(now);
});

describe("describe_activity", () => {
    it("describes a user change, linking the actor and account for admins", async () => {
        await deactivate_user("u_it", "u_admin");
        const [entry] = await list_recent_activity(1);

        expect(await describe_activity(entry, "super_admin")).toMatchObject({
            event_id: "EVT-0001",
            title: "IT Staff deactivated",
            action: "Deactivated an account",
            category: "Accounts",
            actor: "System Administrator",
            actor_role: "Super Administrator",
            actor_href: "/dashboard/users/u_admin/edit",
            actor_activity_href: "/dashboard/activity?actor=System+Administrator",
            detail: "IT Staff",
            related: { label: "IT Staff (it@cdrrmo.gov.ph)", href: "/dashboard/users/u_it/edit" } });
    });

    it("shows names without links to viewers who can't open those pages", async () => {
        await deactivate_user("u_cdrrmo_head", "u_admin");
        const [entry] = await list_recent_activity(1);

        expect(await describe_activity(entry, "it_staff")).toMatchObject({
            actor_href: null,
            related: { label: "CDRRMO Head (head@cdrrmo.gov.ph)", href: null } });
    });

    it("links announcement steps to the notice for roles that can draft", async () => {
        const item = await create_advisory({ title: "Flood suspension", level: "all", coverage: "Citywide", message: "Suspended." }, "u_cdrrmo", now);
        await submit_for_review(item.id, "u_cdrrmo", now);
        await decide_review(item.id, "approved", "u_cdrrmo_head", "", now);
        const [entry] = await list_recent_activity(1);

        expect((await describe_activity(entry, "super_admin")).related).toEqual({ label: "Flood suspension", href: null });
        await save_permissions({ ...default_permissions, super_admin: [...default_permissions.super_admin, "announcements.draft"] });
        expect((await describe_activity(entry, "super_admin")).related).toEqual({ label: "Flood suspension", href: `/dashboard/announcements/${item.id}` });
    });

    it("handles actors without accounts and missing targets", async () => {
        await record_activity({ kind: "sign_in_failed", actor: "stranger@example.com" });
        await record_activity({ kind: "user_deactivated", actor: "System Administrator", actor_id: "u_admin", detail: "Gone", target: { type: "user", id: "u_gone" } });
        const [missing, failed] = await list_recent_activity(2);

        expect(await describe_activity(failed, "super_admin")).toMatchObject({ actor_role: null, actor_href: null, related: null, detail: null });
        expect((await describe_activity(missing, "super_admin")).related).toEqual({ label: "Account no longer exists", href: null });
    });
});
