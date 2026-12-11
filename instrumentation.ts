import type { Instrumentation } from "next";
import { record_server_error } from "@/lib/it/system_health";

// Feeds the IT Staff health cards: every server error is saved to the database.
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
    try {
        await record_server_error({
            path: request.path,
            message: error instanceof Error ? error.message : String(error),
            digest: typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined,
        });
    } catch {
        // The database itself may be what failed; the error is still in the server log.
    }
};
