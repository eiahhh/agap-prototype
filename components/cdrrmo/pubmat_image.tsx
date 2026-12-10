// The pubmat artwork, rendered to PNG by next/og (Satori). Satori only supports flexbox and inline
// styles, and every element with more than one child needs display: flex, so this doesn't use the
// app's Tailwind classes.
//
// Layout follows the city's suspension posts: seal, lead line, a large SUSPENDED, the date in a
// white pill, the details, then the issuer. Only Geist Regular ships with next/og, so the heavy
// lettering comes from a text stroke rather than a bold font.

import type { pubmat_content, pubmat_size } from "@/lib/cdrrmo/pubmat";

const green_ink = "#0f3d22";
const danger = "#a84343";

export function Pubmat_image({ content, size, seal_src }: { content: pubmat_content; size: pubmat_size; seal_src: string }) {
    const is_story = size === "story";
    const k = is_story ? 1.12 : 1; // story text runs a little larger
    const is_draft = content.stage === "draft";
    const seal = is_story ? 300 : is_draft ? 200 : 228;
    const heavy = (px: number) => ({ WebkitTextStroke: `${px}px currentColor` }) as const;

    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: "100%",
                height: "100%",
                color: "white",
                fontFamily: "Geist",
                backgroundColor: "#2f7a3c",
                backgroundImage:
                    "radial-gradient(circle at 85% 8%, rgba(160,230,150,0.55) 0%, rgba(160,230,150,0) 45%), " +
                    "radial-gradient(circle at 10% 95%, rgba(10,50,25,0.55) 0%, rgba(10,50,25,0) 50%), " +
                    "linear-gradient(160deg, #5fae5c 0%, #3b8a46 45%, #1d5a30 100%)",
            }}
        >
            {is_draft && (
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        width: "100%",
                        padding: "14px 0",
                        background: danger,
                        fontSize: 24 * k,
                        letterSpacing: 6,
                        ...heavy(0.6),
                    }}
                >
                    DRAFT · NOT FOR POSTING
                </div>
            )}

            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: is_story ? "center" : "flex-start",
                    flexGrow: 1,
                    width: "100%",
                    padding: `${is_draft ? 34 : 52}px 70px 0`,
                }}
            >
                {/* City seal with a white ring; rounded so a square image with white corners still reads as a circle */}
                <div style={{ display: "flex", padding: 8, borderRadius: 999, background: "white", boxShadow: "0 10px 28px rgba(0,0,0,0.35)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser */}
                    <img src={seal_src} width={seal} height={seal} alt="" style={{ borderRadius: 999 }} />
                </div>

                {/* Lead line */}
                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "center",
                        marginTop: is_story ? 70 : 40,
                        fontSize: 27 * k,
                        lineHeight: 1.35,
                        textAlign: "center",
                        textShadow: "0 2px 6px rgba(0,0,0,0.3)",
                    }}
                >
                    <span>Face-to-face classes in&nbsp;</span>
                    <span style={heavy(0.9)}>{content.levels}</span>
                    <span>&nbsp;{content.place} are</span>
                </div>

                {/* SUSPENDED */}
                <div
                    style={{
                        display: "flex",
                        marginTop: is_story ? 34 : 14,
                        fontSize: 172, // same in both sizes: wider would clip the story
                        lineHeight: 1,
                        letterSpacing: -2,
                        transform: "scaleY(1.32)",
                        color: "white",
                        textShadow: "0 3px 0 #d7ead7, 0 6px 0 #a9cfaa, 0 14px 26px rgba(0,0,0,0.45)",
                        ...heavy(7),
                    }}
                >
                    SUSPENDED
                </div>

                {/* Date pill */}
                <div
                    style={{
                        display: "flex",
                        marginTop: is_story ? 74 : 50,
                        padding: `${14 * k}px ${46 * k}px`,
                        borderRadius: 999,
                        background: "white",
                        color: green_ink,
                        fontSize: 40 * k,
                        letterSpacing: 0.5,
                        boxShadow: "0 0 40px rgba(255,255,255,0.45), 0 10px 22px rgba(0,0,0,0.3)",
                        ...heavy(1.6),
                    }}
                >
                    {content.date}
                </div>

                {/* Details */}
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        marginTop: is_story ? 70 : 38,
                        fontSize: 27 * k,
                        lineHeight: 1.42,
                        textAlign: "center",
                        textShadow: "0 2px 6px rgba(0,0,0,0.3)",
                    }}
                >
                    {content.message}
                </div>
            </div>

            {/* Issuer */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: `${is_story ? 40 : 24}px 70px ${is_story ? 80 : 40}px` }}>
                <div style={{ display: "flex", fontSize: 40 * k, letterSpacing: 1, textShadow: "0 3px 8px rgba(0,0,0,0.35)", ...heavy(1.4) }}>
                    {content.issuer.toUpperCase()}
                </div>
                <div style={{ display: "flex", gap: 14, marginTop: 8, fontSize: 18 * k, color: "rgba(255,255,255,0.85)" }}>
                    <span>{content.issued}</span>
                    <span>·</span>
                    <span>{is_draft ? "Awaiting review in AGAP" : content.is_updated ? "Updated · approved through AGAP" : "Reviewed and approved through AGAP"}</span>
                </div>
            </div>
        </div>
    );
}
