import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { Pubmat_image } from "@/components/cdrrmo/pubmat_image";
import { record_activity } from "@/lib/admin/system_activity";
import { has_permission } from "@/lib/auth/permissions";
import { get_session } from "@/lib/auth/session";
import { find_session_user } from "@/lib/auth/session_user";
import { find_advisory } from "@/lib/cdrrmo/advisories";
import { is_pubmat_size, pubmat_content, pubmat_filename, pubmat_sizes } from "@/lib/cdrrmo/pubmat";

// The City of Dasmariñas seal, read once and reused.
let seal_src: Promise<string> | null = null;
function load_seal(): Promise<string> {
    seal_src ??= readFile(join(process.cwd(), "public/pubmat/dasmarinas_seal.png")).then((bytes) => `data:image/png;base64,${bytes.toString("base64")}`);
    return seal_src;
}

// The pubmat PNG for one notice: ?size=post|story, and &download=1 to save it as a file.
// The proxy already checks the route; this checks again because route handlers can be called directly.
export async function GET(request: NextRequest, { params }: RouteContext<"/dashboard/announcements/[id]/pubmat">) {
    const user = await find_session_user(await get_session());
    if (!user) return new Response("Sign in to see pubmats.", { status: 401 });
    if (!await has_permission(user.role, "announcements.draft")) {
        return new Response("Your role isn't allowed to see pubmats.", { status: 403 });
    }

    const item = await find_advisory((await params).id);
    if (!item) return new Response("This announcement doesn't exist.", { status: 404 });

    const requested = request.nextUrl.searchParams.get("size");
    const size = is_pubmat_size(requested) ? requested : "post";
    const content = pubmat_content(item, size);
    if (!content) return new Response("Cancelled and archived announcements don't have a pubmat.", { status: 404 });

    const is_download = request.nextUrl.searchParams.get("download") === "1";
    if (is_download) {
        await record_activity({
            kind: "pubmat_downloaded",
            actor: user.name,
            actor_id: user.id,
            detail: `${item.title} · ${pubmat_sizes[size].label}${content.stage === "draft" ? " · draft" : ""}`,
            target: { type: "announcement", id: item.id },
        });
    }

    return new ImageResponse(<Pubmat_image content={content} size={size} seal_src={await load_seal()} />, {
        width: pubmat_sizes[size].width,
        height: pubmat_sizes[size].height,
        headers: {
            "Cache-Control": "no-store",
            ...(is_download ? { "Content-Disposition": `attachment; filename="${pubmat_filename(item, size)}"` } : {}),
        },
    });
}
