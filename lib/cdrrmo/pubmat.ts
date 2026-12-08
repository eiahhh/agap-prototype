// Automated pubmats: a ready-to-post image for each class suspension notice, made from the notice
// itself so nobody has to lay one out by hand. There is no Figma frame for it, so it follows the
// AGAP colours and type. Rendered to PNG by app/dashboard/announcements/[id]/pubmat/route.tsx.

import { advisory_level_labels, is_archived, type advisory, type advisory_level } from "./advisories";

export const pubmat_sizes = {
    post: { width: 1080, height: 1080, label: "Post (1080 × 1080)" },
    story: { width: 1080, height: 1920, label: "Story (1080 × 1920)" },
} as const;
export type pubmat_size = keyof typeof pubmat_sizes;

export function is_pubmat_size(value: unknown): value is pubmat_size {
    return typeof value === "string" && Object.hasOwn(pubmat_sizes, value);
}

// Longest message each size shows in full; longer ones are cut at a word with "…".
export const pubmat_message_limits: Record<pubmat_size, number> = { post: 260, story: 520 };

// Each level band gets its own accent, so a college-only notice doesn't read like a citywide one.
export const pubmat_level_accents: Record<advisory_level, string> = {
    all: "#a84343", // danger red: every level is suspended
    preschool_to_high_school: "#c2691b",
    preschool_to_elementary: "#a56a13", // warn amber
    college: "#2f5f8f",
};

export type pubmat_stage = "final" | "draft";

export type pubmat_content = {
    stage: pubmat_stage; // drafts carry a "Draft · not for posting" band
    eyebrow: string;
    title: string;
    levels: string;
    accent: string;
    coverage: string;
    message: string;
    issued: string; // "Issued Dec 9, 2026 · 5:00 AM"
    is_updated: boolean;
    source: string;
};

const issued_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });

// Which notices get a pubmat: published ones (final) and ones still in review (draft preview).
// Cancelled and archived notices don't, so an outdated image can't be downloaded and reposted.
export function pubmat_stage_of(item: advisory): pubmat_stage | null {
    if (item.status === "cancelled" || is_archived(item)) return null;
    return item.status === "published" ? "final" : "draft";
}

export function fit_text(text: string, limit: number): string {
    const clean = text.replace(/\s+/g, " ").trim();
    if (clean.length <= limit) return clean;
    const cut = clean.slice(0, limit - 1);
    const at_word = cut.lastIndexOf(" ");
    return `${(at_word > limit * 0.6 ? cut.slice(0, at_word) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

export function pubmat_content(item: advisory, size: pubmat_size): pubmat_content | null {
    const stage = pubmat_stage_of(item);
    if (!stage) return null;
    const issued_at = item.last_sent_at ?? item.published_at ?? item.scheduled_for ?? item.updated_at;
    const issued_label = stage === "final" ? "Issued" : item.status === "scheduled" ? "Scheduled for" : "Drafted";
    return {
        stage,
        eyebrow: "Class suspension advisory",
        title: fit_text(item.title, size === "post" ? 90 : 120),
        levels: advisory_level_labels[item.level],
        accent: pubmat_level_accents[item.level],
        coverage: fit_text(item.coverage, 80),
        message: fit_text(item.message, pubmat_message_limits[size]),
        issued: `${issued_label} ${issued_format.format(issued_at)}`,
        is_updated: (item.revisions?.length ?? 0) > 0,
        source: "CDRRMO Dasmariñas City",
    };
}

// "agap-pubmat-suspension-of-classes-post.png"
export function pubmat_filename(item: advisory, size: pubmat_size): string {
    const slug = item.title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "notice";
    return `agap-pubmat-${slug}-${size}.png`;
}
