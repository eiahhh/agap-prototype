// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { create_advisory, find_advisory, list_advisories, reset_advisories, type advisory } from "@/lib/cdrrmo/advisories";
import { fit_text, pubmat_content, pubmat_filename, pubmat_level_accents, pubmat_message_limits, pubmat_stage_of, is_pubmat_size } from "@/lib/cdrrmo/pubmat";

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
    it("takes the title, levels, coverage, message and issue time from the notice", () => {
        const item = published();
        const content = pubmat_content(item, "post")!;

        expect(content).toMatchObject({ stage: "final", eyebrow: "Class suspension advisory", coverage: item.coverage, source: "CDRRMO Dasmariñas City" });
        expect(content.title).toBe(item.title);
        expect(content.accent).toBe(pubmat_level_accents[item.level]);
        expect(content.issued).toMatch(/^Issued /);
    });

    it("labels drafts and scheduled notices by when they were drafted or will go out", () => {
        expect(pubmat_content(draft(), "post")!.issued).toMatch(/^Drafted /);
        expect(pubmat_content(draft({ status: "scheduled", scheduled_for: Date.now() + 60_000 }), "post")!.issued).toMatch(/^Scheduled for /);
    });

    it("gives every level its own accent", () => {
        expect(new Set(Object.values(pubmat_level_accents)).size).toBe(4);
        expect(pubmat_content(draft({ level: "all" }), "post")!.levels).toBe("All levels, public and private");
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
