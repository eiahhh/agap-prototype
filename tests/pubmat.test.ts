// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { create_advisory, find_advisory, list_advisories, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { fit_text, pubmat_content, pubmat_date, pubmat_filename, pubmat_message_limits, pubmat_stage_of, is_pubmat_size } from "@/lib/cdrrmo/pubmat";

afterEach(() => reset_advisories());

const published = () => list_advisories().find((item) => item.status === "published" && !item.archived_at)!;

function draft(overrides: Partial<advisory> = {}): advisory {
    const item = create_advisory({ title: "Suspension of classes", level: "college", coverage: "Citywide", message: "Classes are suspended." }, "u_cdrrmo");
    return Object.assign(find_advisory(item.id)!, overrides);
}

describe("pubmat: which notices get one", () => {
    it("makes a final pubmat for published notices and a draft preview for ones in review", () => {
        expect(pubmat_stage_of(published())).toBe("final");
        expect(pubmat_stage_of(draft())).toBe("draft");
        expect(pubmat_stage_of(draft({ status: "scheduled", scheduled_for: Date.now() + 60_000 }))).toBe("draft");
    });

    it("makes none for cancelled or archived notices, so outdated images can't be reposted", () => {
        expect(pubmat_stage_of(draft({ status: "cancelled" }))).toBeNull();
        expect(pubmat_stage_of({ ...published(), archived_at: Date.now() })).toBeNull();
        expect(pubmat_content(draft({ status: "cancelled" }), "post")).toBeNull();
    });
});

describe("pubmat: content", () => {
    it("takes the levels, coverage, date, message and issue time from the notice, issued by CDRRMO Imus", () => {
        const item = published();
        const content = pubmat_content(item, "post")!;

        expect(content).toMatchObject({ stage: "final", title: item.title, issuer: "CDRRMO · City of Imus" });
        expect(content.date).toBe(pubmat_date(item.published_at!));
        expect(content.issued).toMatch(/^Issued /);
    });

    it("writes the lead line's levels and place", () => {
        expect(pubmat_content(draft({ level: "all", coverage: "Citywide" }), "post")).toMatchObject({
            levels: "ALL LEVELS (PUBLIC AND PRIVATE)",
            place: "citywide",
        });
        expect(pubmat_content(draft({ level: "college", coverage: "Alapan I-A, Bucandala I" }), "post")).toMatchObject({
            levels: "COLLEGE AND GRADUATE SCHOOL",
            place: "in Alapan I-A, Bucandala I",
        });
    });

    it("dates scheduled notices by the day they go out", () => {
        const at = Date.UTC(2026, 8, 9, 22, 0); // 10 Sep 2026, 6:00 AM in Manila
        expect(pubmat_content(draft({ status: "scheduled", scheduled_for: at }), "post")!.date).toBe("10 SEPTEMBER 2026, THURSDAY");
    });

    it("labels drafts and scheduled notices by when they were drafted or will go out", () => {
        expect(pubmat_content(draft(), "post")!.issued).toMatch(/^Drafted /);
        expect(pubmat_content(draft({ status: "scheduled", scheduled_for: Date.now() + 60_000 }), "post")!.issued).toMatch(/^Scheduled for /);
    });

    it("marks notices updated after publishing", () => {
        expect(pubmat_content({ ...published(), revisions: [{} as never] }, "post")!.is_updated).toBe(true);
    });

    it("fits long messages to each size, cutting at a word", () => {
        const long = draft({ message: "Heavy rain expected in the afternoon. ".repeat(30) });
        const post = pubmat_content(long, "post")!.message;
        const story = pubmat_content(long, "story")!.message;

        expect(post.length).toBeLessThanOrEqual(pubmat_message_limits.post);
        expect(story.length).toBeLessThanOrEqual(pubmat_message_limits.story);
        expect(story.length).toBeGreaterThan(post.length);
        expect(post.endsWith("…")).toBe(true);
        expect(post).not.toMatch(/\s…$/);
    });

    it("leaves short text alone and tidies whitespace", () => {
        expect(fit_text("  Classes\n\nsuspended  ", 50)).toBe("Classes suspended");
        expect(fit_text("Classes suspended today in all schools", 20)).toBe("Classes suspended…");
    });
});

describe("pubmat: files", () => {
    it("names the download after the notice and size", () => {
        expect(pubmat_filename(draft({ title: "Suspensión of Classes: Dec 9!" }), "story")).toBe("agap-pubmat-suspension-of-classes-dec-9-story.png");
    });

    it("accepts only the two sizes", () => {
        expect(is_pubmat_size("post")).toBe(true);
        expect(is_pubmat_size("story")).toBe(true);
        expect(is_pubmat_size("banner")).toBe(false);
        expect(is_pubmat_size("toString")).toBe(false);
    });
});
