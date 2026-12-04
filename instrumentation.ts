import type { Instrumentation } from "next";
import { mark_server_started, record_server_error } from "@/lib/it/system_health";

// Feeds the IT Staff health cards: when the server started and every server error it hits.
export function register() {
    mark_server_started();
}

export const onRequestError: Instrumentation.onRequestError = (error, request) => {
    record_server_error({
        path: request.path,
        message: error instanceof Error ? error.message : String(error),
        digest: typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined,
    });
};
