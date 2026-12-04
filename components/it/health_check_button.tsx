"use client";

import { useFormStatus } from "react-dom";
import { run_health_check } from "@/app/dashboard/monitoring/actions";
import { admin_outline_button_class } from "@/components/admin/admin_styles";

export function Health_check_button() {
    return (
        <form action={run_health_check}>
            <Submit />
        </form>
    );
}

function Submit() {
    const { pending } = useFormStatus();
    return (
        <button type="submit" disabled={pending} className={admin_outline_button_class}>
            {pending ? "Checking…" : "Run health check"}
        </button>
    );
}
