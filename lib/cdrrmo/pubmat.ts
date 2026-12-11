// Automated pubmats: a ready-to-post image for each class suspension notice, made from the notice
// itself so nobody has to lay one out by hand. The layout follows the city's own suspension posts:
// seal, "Face-to-face classes in … are", a large SUSPENDED, the date, then the details.
// Rendered to PNG by app/dashboard/announcements/[id]/pubmat/route.tsx.

import { is_archived, type advisory, type advisory_level } from "./advisories";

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

// How each level reads in the lead line: "Face-to-face classes in ALL LEVELS (PUBLIC AND PRIVATE) are".
export const pubmat_level_phrases: Record<advisory_level, string> = {
    all: "all levels (public and private)",
    preschool_to_high_school: "preschool to senior high school",
    preschool_to_elementary: "preschool to elementary",
    college: "college and graduate school",
};

export const pubmat_issuer = "CDRRMO · City of Dasmariñas";

export type pubmat_stage = "final" | "draft";

export type pubmat_content = {
    stage: pubmat_stage; // drafts carry a "Draft · not for posting" band
    title: string; // for the image's alt text
    levels: string; // "ALL LEVELS (PUBLIC AND PRIVATE)"
    place: string; // "citywide" or "in Barangays Alapan I-A, Bucandala I"
    date: string; // "10 SEPTEMBER 2026, THURSDAY", the day it applies
    message: string;
    issued: string; // "Issued Dec 9, 2026, 5:00 AM"
    is_updated: boolean;
    issuer: string;
};

const issued_format = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const day_format = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Manila" });
const weekday_format = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "Asia/Manila" });

// "10 SEPTEMBER 2026, THURSDAY" in Manila time.
export function pubmat_date(at: number): string {
    return `${day_format.format(at)}, ${weekday_format.format(at)}`.toUpperCase();
}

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
    const coverage = item.coverage.trim();
    return {
        stage,
        title: item.title,
        levels: pubmat_level_phrases[item.level].toUpperCase(),
        place: !coverage || /^citywide$/i.test(coverage) ? "citywide" : `in ${fit_text(coverage, 70)}`,
        // The notice has no separate "effective date", so this is the day it goes out.
        date: pubmat_date(item.scheduled_for ?? item.published_at ?? item.updated_at),
        message: fit_text(item.message, pubmat_message_limits[size]),
        issued: `${issued_label} ${issued_format.format(issued_at)}`,
        is_updated: (item.revisions?.length ?? 0) > 0,
        issuer: pubmat_issuer,
    };
}

// "agap-pubmat-suspension-of-classes-post.png"
export function pubmat_filename(item: advisory, size: pubmat_size): string {
    const slug = item.title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "notice";
    return `agap-pubmat-${slug}-${size}.png`;
}
