// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { create_advisory, find_advisory, list_advisories, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { fit_text, pubmat_content, pubmat_date, pubmat_filename, pubmat_message_limits, pubmat_stage_of, is_pubmat_size } from "@/lib/cdrrmo/pubmat";

afterEach(async () => await reset_advisories());

const published = async () => (await list_advisories()).find((item) => item.status === "published" && !item.archived_at)!;

async function draft(overrides: Partial<advisory> = {}): Promise<advisory> {
    const item = await create_advisory({ title: "Suspension of classes", level: "college", coverage: "Citywide", message: "Classes are suspended." }, "u_cdrrmo");
    return Object.assign((await find_advisory(item.id))!, overrides);
}

describe("pubmat: which notices get one", () => {
    it("makes a final pubmat for published notices and a draft preview for ones in review", async () => {
        expect(pubmat_stage_of(await published())).toBe("final");
        expect(pubmat_stage_of(await draft())).toBe("draft");
        expect(pubmat_stage_of(await draft({ status: "scheduled", scheduled_for: Date.now() + 60_000 }))).toBe("draft");
    });

    it("makes none for cancelled or archived notices, so outdated images can't be reposted", async () => {
        expect(pubmat_stage_of(await draft({ status: "cancelled" }))).toBeNull();
        expect(pubmat_stage_of({ ...(await published()), archived_at: Date.now() })).toBeNull();
        expect(pubmat_content(await draft({ status: "cancelled" }), "post")).toBeNull();
    });
});

describe("pubmat: content", () => {
    it("takes the levels, coverage, date, message and issue time from the notice, issued by CDRRMO Dasmariñas", async () => {
        const item = await published();
        const content = pubmat_content(item, "post")!;

        expect(content).toMatchObject({ stage: "final", title: item.title, issuer: "CDRRMO · City of Dasmariñas" });
        expect(content.date).toBe(pubmat_date(item.published_at!));
        expect(content.issued).toMatch(/^Issued /);
    });

    it("writes the lead line's levels and place", async () => {
        expect(pubmat_content(await draft({ level: "all", coverage: "Citywide" }), "post")).toMatchObject({
            levels: "ALL LEVELS (PUBLIC AND PRIVATE)",
            place: "citywide" });
        expect(pubmat_content(await draft({ level: "college", coverage: "Alapan I-A, Bucandala I" }), "post")).toMatchObject({
            levels: "COLLEGE AND GRADUATE SCHOOL",
            place: "in Alapan I-A, Bucandala I" });
    });

    it("dates scheduled notices by the day they go out", async () => {
        const at = Date.UTC(2026, 8, 9, 22, 0); // 10 Sep 2026, 6:00 AM in Manila
        expect(pubmat_content(await draft({ status: "scheduled", scheduled_for: at }), "post")!.date).toBe("10 SEPTEMBER 2026, THURSDAY");
    });

    it("labels drafts and scheduled notices by when they were drafted or will go out", async () => {
        expect(pubmat_content(await draft(), "post")!.issued).toMatch(/^Drafted /);
        expect(pubmat_content(await draft({ status: "scheduled", scheduled_for: Date.now() + 60_000 }), "post")!.issued).toMatch(/^Scheduled for /);
    });

    it("marks notices updated after publishing", async () => {
        expect(pubmat_content({ ...(await published()), revisions: [{} as never] }, "post")!.is_updated).toBe(true);
    });

    it("fits long messages to each size, cutting at a word", async () => {
        const long = await draft({ message: "Heavy rain expected in the afternoon. ".repeat(30) });
        const post = pubmat_content(long, "post")!.message;
        const story = pubmat_content(long, "story")!.message;

        expect(post.length).toBeLessThanOrEqual(pubmat_message_limits.post);
        expect(story.length).toBeLessThanOrEqual(pubmat_message_limits.story);
        expect(story.length).toBeGreaterThan(post.length);
        expect(post.endsWith("…")).toBe(true);
        expect(post).not.toMatch(/\s…$/);
    });

    it("leaves short text alone and tidies whitespace", async () => {
        expect(fit_text("  Classes\n\nsuspended  ", 50)).toBe("Classes suspended");
        expect(fit_text("Classes suspended today in all schools", 20)).toBe("Classes suspended…");
    });
});

describe("pubmat: files", () => {
    it("names the download after the notice and size", async () => {
        expect(pubmat_filename(await draft({ title: "Suspensión of Classes: Dec 9!" }), "story")).toBe("agap-pubmat-suspension-of-classes-dec-9-story.png");
    });

    it("accepts only the two sizes", async () => {
        expect(is_pubmat_size("post")).toBe(true);
        expect(is_pubmat_size("story")).toBe(true);
        expect(is_pubmat_size("banner")).toBe(false);
        expect(is_pubmat_size("toString")).toBe(false);
    });
});
