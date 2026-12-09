import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Status_page } from "@/components/errors/status_page";
import { default_maintenance_message, get_maintenance } from "@/lib/it/maintenance";

export const metadata: Metadata = {
    title: "AGAP | Under Maintenance",
};

// What everyone without maintenance access sees while maintenance mode is on (proxy.ts sends them
// here). The Figma file has no frame for it, so it uses the same layout as the 403 and 404 pages.
export default function maintenance_page() {
    return (
        <Suspense fallback={<Maintenance_screen message={default_maintenance_message} />}>
            <Live_maintenance_screen />
        </Suspense>
    );
}

// The message is IT Staff's latest, so it is read on each request rather than at build time.
async function Live_maintenance_screen() {
    await connection();
    return <Maintenance_screen message={(await get_maintenance()).message} />;
}

function Maintenance_screen({ message }: { message: string }) {
    return <Status_page code="Maintenance" title="We'll be back soon" message={message} link_href="/dashboard" link_label="Try again" />;
}
