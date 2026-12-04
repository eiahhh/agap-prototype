// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.hoisted runs before the imports below, so the mocks exist when the modules load.
const { cookie_jar } = await vi.hoisted(async () => {
    const { create_cookie_jar } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api }));

import { NextRequest } from "next/server";
import { GET as export_archive } from "@/app/dashboard/records/archive/route";
import { GET as export_records } from "@/app/dashboard/records/export/route";
import { clear_system_activity, find_activity, list_recent_activity } from "@/lib/admin/system_activity";
import { deactivate_user } from "@/lib/admin/user_management";
import { reset_users } from "@/lib/auth/demo_users";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import {
    cancel_advisory,
    create_advisory,
    decide_review,
    publish_advisory,
    reset_advisories,
    submit_for_review,
} from "@/lib/cdrrmo/advisories";

const now = Date.UTC(2026, 10, 26, 2, 0);

function draft(title = "Suspension of classes due to flooding") {
    return create_advisory({ title, level: "all", coverage: "Citywide", message: "Classes are suspended." }, "u_cdrrmo", now);
}

beforeEach(() => {
    reset_advisories(now);
    reset_users();
    clear_system_activity();
    cookie_jar.store.clear();
});

describe("logging key actions", () => {
    it("logs approvals and publishes with who did it and which notice", () => {
        const item = draft();
        submit_for_review(item.id, "u_cdrrmo", now);
        decide_review(item.id, "approved", "u_cdrrmo_head", "", now + 1);
        publish_advisory(item.id, "u_cdrrmo", now + 2);

        expect(list_recent_activity(5)).toEqual([
            expect.objectContaining({ kind: "announcement_published", actor: "CDRRMO Officer", actor_id: "u_cdrrmo", detail: item.title }),
            expect.objectContaining({ kind: "announcement_approved", actor: "CDRRMO Head", target: { type: "announcement", id: item.id } }),
        ]);
    });

    it("logs notices sent back and cancelled", () => {
        const item = draft();
        submit_for_review(item.id, "u_cdrrmo", now);
        decide_review(item.id, "changes_requested", "u_cdrrmo_head", "Add the barangays.", now + 1);
        cancel_advisory(item.id, "u_cdrrmo", now + 2);

        expect(list_recent_activity(5).map((entry) => entry.kind)).toEqual(["announcement_cancelled", "announcement_changes_requested"]);
    });

    it("doesn't log steps that were refused", () => {
        const item = draft();
        publish_advisory(item.id, "u_cdrrmo", now); // not approved yet
        decide_review(item.id, "approved", "u_cdrrmo_head", "", now); // not in review

        expect(list_recent_activity(5)).toEqual([]);
    });

    it("logs user changes with the account they were about", () => {
        deactivate_user("u_it", "u_admin");

        const [entry] = list_recent_activity(1);
        expect(entry).toMatchObject({ kind: "user_deactivated", actor: "System Administrator", actor_id: "u_admin", target: { type: "user", id: "u_it" } });
        expect(find_activity(entry.id)).toEqual(entry);
        expect(find_activity(9999)).toBeNull();
    });

    it("logs CSV exports with what was downloaded", async () => {
        const token = await sign_session({ user_id: "u_admin", role: "super_admin", expires_at: Date.now() + 60_000 });
        cookie_jar.store.set(session_cookie_name, { value: token });

        await export_archive(new NextRequest("http://localhost:3000/dashboard/records/archive?tab=weather"));
        await export_records(new NextRequest("http://localhost:3000/dashboard/records/export"));

        expect(list_recent_activity(2).map((entry) => [entry.kind, entry.detail])).toEqual([
            ["records_exported", expect.stringMatching(/^Announcement records · \d+ rows$/)],
            ["records_exported", "Weather reports archive · 90 rows"],
        ]);
    });
});
