// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookie_jar } = await vi.hoisted(async () => {
    const { create_cookie_jar } = await import("./helpers/mock_next");
    return { cookie_jar: create_cookie_jar() };
});

vi.mock("next/headers", () => ({ cookies: async () => cookie_jar.api, headers: async () => new Headers() }));

import { NextRequest } from "next/server";
import { GET } from "@/app/dashboard/announcements/[id]/pubmat/route";
import { list_all_activity } from "@/lib/admin/system_activity";
import type { user_role } from "@/lib/auth/demo_users";
import { session_cookie_name, sign_session } from "@/lib/auth/session_token";
import { list_advisories, reset_advisories } from "@/lib/cdrrmo/advisories";

const ids: Record<user_role, string> = { cdrrmo: "u_cdrrmo", super_admin: "u_admin", it_staff: "u_it" };

async function sign_in_as(role: user_role) {
    cookie_jar.store.set(session_cookie_name, { value: await sign_session({ user_id: ids[role], role, expires_at: Date.now() + 60_000 }) });
}

function fetch_pubmat(id: string, query = "") {
    const request = new NextRequest(new URL(`/dashboard/announcements/${id}/pubmat${query}`, "http://localhost:3000"));
    return GET(request, { params: Promise.resolve({ id }) });
}

const published = async () => (await list_advisories()).find((item) => item.status === "published" && !item.archived_at)!;

beforeEach(async () => cookie_jar.store.clear());
afterEach(async () => {
    await reset_advisories();
});

describe("pubmat image route", () => {
    it("renders a 1080 × 1080 PNG by default and a 1080 × 1920 story on request", async () => {
        await sign_in_as("cdrrmo");
        const post = await fetch_pubmat((await published()).id);
        expect(post.status).toBe(200);
        expect(post.headers.get("content-type")).toBe("image/png");
        const post_bytes = new DataView(await post.arrayBuffer());
        expect([post_bytes.getUint32(16), post_bytes.getUint32(20)]).toEqual([1080, 1080]); // PNG header width, height

        const story = new DataView(await (await fetch_pubmat((await published()).id, "?size=story")).arrayBuffer());
        expect([story.getUint32(16), story.getUint32(20)]).toEqual([1080, 1920]);
    }, 30_000);

    it("saves it as a named file and logs the download", async () => {
        await sign_in_as("cdrrmo");
        const item = await published();
        const response = await fetch_pubmat(item.id, "?size=story&download=1");

        expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="agap-pubmat-.+-story\.png"$/);
        expect((await list_all_activity()).at(-1)).toMatchObject({
            kind: "pubmat_downloaded",
            actor_id: "u_cdrrmo",
            detail: `${item.title} · Story (1080 × 1920)`,
            target: { type: "announcement", id: item.id } });
    }, 30_000);

    it("doesn't log previews", async () => {
        await sign_in_as("cdrrmo");
        await fetch_pubmat((await published()).id);
        expect(await list_all_activity()).toHaveLength(0);
    }, 30_000);

    it("refuses signed-out visitors and roles that can't draft announcements", async () => {
        expect((await fetch_pubmat((await published()).id)).status).toBe(401);
        await sign_in_as("it_staff");
        expect((await fetch_pubmat((await published()).id)).status).toBe(403);
    });

    it("has no pubmat for unknown or cancelled announcements", async () => {
        await sign_in_as("cdrrmo");
        expect((await fetch_pubmat("missing")).status).toBe(404);
        const cancelled = (await list_advisories()).find((item) => item.status === "cancelled")!;
        expect((await fetch_pubmat(cancelled.id)).status).toBe(404);
    });
});
