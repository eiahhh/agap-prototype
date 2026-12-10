import { pubmat_sizes, pubmat_stage_of, type pubmat_size } from "@/lib/cdrrmo/pubmat";
import type { advisory } from "@/lib/cdrrmo/advisories";

const download_class =
    "flex h-9 items-center rounded-[10px] border-[0.8px] border-agap-line bg-white px-4 text-[11px] font-semibold text-agap-ink transition hover:border-agap-700 hover:text-agap-700";

// The automated pubmat on an announcement's page: a preview made from the notice, plus PNG downloads
// for a feed post and a story. Drafts get a preview marked "not for posting"; cancelled and archived
// notices get none.
export function Pubmat_panel({ item }: { item: advisory }) {
    const stage = pubmat_stage_of(item);
    if (!stage) return null;

    // The version changes whenever the notice does, so the browser never shows an old preview.
    const src = (size: pubmat_size, download = false) =>
        `/dashboard/announcements/${item.id}/pubmat?size=${size}&v=${item.updated_at}${download ? "&download=1" : ""}`;

    return (
        <section aria-labelledby="pubmat-heading" className="mt-8">
            <div className="flex flex-wrap items-center gap-2">
                <h2 id="pubmat-heading" className="text-base font-medium text-agap-ink">
                    Pubmat
                </h2>
                <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        stage === "final" ? "bg-agap-100 text-agap-700" : "bg-agap-danger-soft text-agap-danger"
                    }`}
                >
                    {stage === "final" ? "Ready to post" : "Draft preview"}
                </span>
            </div>
            <p className="mt-1 text-xs leading-[18px] text-agap-muted">
                {stage === "final"
                    ? "Made from this notice automatically. It updates when the notice does."
                    : "Marked “Draft · not for posting” until the notice is published."}
            </p>

            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG from a route handler */}
                <img
                    src={src("post")}
                    alt={`Pubmat for ${item.title}`}
                    width={1080}
                    height={1080}
                    loading="lazy"
                    className="aspect-square w-full max-w-[360px] rounded-[10px] border-[0.8px] border-agap-line bg-agap-mist"
                />
                <div className="flex flex-wrap gap-2">
                    {(Object.keys(pubmat_sizes) as pubmat_size[]).map((size) => (
                        <a key={size} href={src(size, true)} download className={download_class}>
                            Download {pubmat_sizes[size].label.toLowerCase()}
                        </a>
                    ))}
                </div>
            </div>
        </section>
    );
}
