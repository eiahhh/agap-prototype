import { headers } from "next/headers";
import { after, connection } from "next/server";
import { record_response, request_start_header } from "@/lib/it/system_health";

// Renders nothing. Once the page has finished streaming, records how long it took since the proxy
// stamped the request, for the IT Staff response time card.
export async function Response_timer() {
    await connection(); // prerendering stops here: only real requests are timed
    const started_at = Number((await headers()).get(request_start_header));
    if (Number.isFinite(started_at) && started_at > 0) {
        after(() => record_response(Date.now() - started_at).catch(() => {}));
    }
    return null;
}
