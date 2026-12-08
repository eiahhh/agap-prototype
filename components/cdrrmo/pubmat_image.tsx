// The pubmat artwork, rendered to PNG by next/og (Satori). Satori only supports flexbox and inline
// styles, and every element with more than one child needs display: flex, so this doesn't use the
// app's Tailwind classes. Colours are the AGAP tokens from app/globals.css.

import type { pubmat_content, pubmat_size } from "@/lib/cdrrmo/pubmat";

const color = {
    green_900: "#164c31",
    green_700: "#1b5e3b",
    green_300: "#a7d7b0",
    green_100: "#dff1e3",
    ink: "#183d2b",
    muted: "#68786d",
    line: "#dce8df",
    mist: "#f4f8f4",
    danger: "#a84343",
};

// The AGAP mark (components/login/agap_logo.tsx): a rounded square turned 45° with three circles.
// Drawn as an SVG because Satori doesn't rotate an element together with its children.
const mark_svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 47 47"><g transform="rotate(45 15.5 15.5)" fill="${color.green_300}"><rect width="31" height="31" rx="15.2"/><circle cx="4" cy="15" r="10"/><circle cx="15" cy="4" r="10"/><circle cx="22" cy="22" r="10"/></g></svg>`;
const mark_src = `data:image/svg+xml;base64,${Buffer.from(mark_svg).toString("base64")}`;

function Logo_mark({ size }: { size: number }) {
    // eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser
    return <img src={mark_src} width={size} height={size} alt="" />;
}

export function Pubmat_image({ content, size }: { content: pubmat_content; size: pubmat_size }) {
    const is_story = size === "story";
    const pad = is_story ? 88 : 72;
    const is_draft = content.stage === "draft";

    return (
        <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: color.mist, color: color.ink, fontFamily: "Geist" }}>
            {/* Header: AGAP brand and the issuing office */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: color.green_900, padding: `${is_story ? 64 : 44}px ${pad}px` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
                    <Logo_mark size={is_story ? 64 : 54} />
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        <div style={{ fontSize: is_story ? 46 : 40, color: "white", letterSpacing: -1.5, lineHeight: 1.1 }}>AGAP</div>
                        <div style={{ fontSize: is_story ? 21 : 18, color: color.green_300 }}>Alert &amp; Guidance Portal</div>
                    </div>
                </div>
                <div style={{ display: "flex", fontSize: is_story ? 24 : 21, color: color.green_300, textAlign: "right" }}>{content.source}</div>
            </div>

            {/* Level accent strip */}
            <div style={{ display: "flex", height: 14, background: content.accent }} />

            {is_draft && (
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        padding: "16px 0",
                        background: color.danger,
                        color: "white",
                        fontSize: is_story ? 30 : 26,
                        letterSpacing: 6,
                    }}
                >
                    DRAFT · NOT FOR POSTING
                </div>
            )}

            {/* Body */}
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    flexGrow: 1,
                    justifyContent: is_story ? "center" : "flex-start",
                    padding: `${is_story ? 40 : 58}px ${pad}px ${is_story ? 40 : 0}px`,
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <div style={{ display: "flex", fontSize: is_story ? 28 : 24, letterSpacing: 5, color: content.accent }}>
                        {content.eyebrow.toUpperCase()}
                    </div>
                    {content.is_updated && (
                        <div style={{ display: "flex", fontSize: is_story ? 22 : 19, padding: "6px 16px", borderRadius: 999, background: "#fff6e4", color: "#a56a13" }}>
                            UPDATED
                        </div>
                    )}
                </div>

                <div style={{ display: "flex", marginTop: 22, fontSize: is_story ? 92 : 66, lineHeight: 1.08, letterSpacing: is_story ? -3 : -2.2, color: color.ink }}>
                    {content.title}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: is_story ? 48 : 32 }}>
                    <div style={{ display: "flex", fontSize: is_story ? 30 : 25, padding: "12px 24px", borderRadius: 999, background: content.accent, color: "white" }}>
                        {content.levels}
                    </div>
                    <div
                        style={{
                            display: "flex",
                            fontSize: is_story ? 30 : 25,
                            padding: "12px 24px",
                            borderRadius: 999,
                            background: color.green_100,
                            color: color.green_700,
                        }}
                    >
                        {content.coverage}
                    </div>
                </div>

                <div
                    style={{
                        display: "flex",
                        marginTop: is_story ? 64 : 38,
                        paddingLeft: 28,
                        borderLeft: `6px solid ${color.green_300}`,
                        fontSize: is_story ? 40 : 30,
                        lineHeight: 1.45,
                        color: color.ink,
                    }}
                >
                    {content.message}
                </div>
            </div>

            {/* Footer: when it was issued and where to check it */}
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    margin: `0 ${pad}px`,
                    padding: `${is_story ? 36 : 28}px 0 ${is_story ? 72 : 46}px`,
                    borderTop: `2px solid ${color.line}`,
                    fontSize: is_story ? 25 : 21,
                    color: color.muted,
                }}
            >
                <div style={{ display: "flex" }}>{content.issued}</div>
                <div style={{ display: "flex", color: is_draft ? color.danger : color.green_700 }}>
                    {is_draft ? "Awaiting review in AGAP" : "Reviewed and approved through AGAP"}
                </div>
            </div>
        </div>
    );
}
