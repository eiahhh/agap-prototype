"use client";

import { useState, useTransition } from "react";
import { reset_password_action, type account_action_state } from "@/app/dashboard/users/actions";
import type { user_status } from "@/lib/auth/demo_users";
import { admin_outline_button_class, admin_primary_button_class, row_button_padding } from "./admin_styles";
import { User_row_actions } from "./user_row_actions";

const status_help: Record<user_status, string> = {
    active: "Deactivating signs them out and blocks sign-in. Their records are kept.",
    pending: "Invited and waiting for approval. Approving lets them sign in.",
    deactivated: "Access is suspended. Activating lets them sign in again with their current password.",
};

// Status and password controls on an account's page.
export function Account_actions({
    user_id,
    name,
    status,
    is_self,
}: {
    user_id: string;
    name: string;
    status: user_status;
    is_self: boolean;
}) {
    return (
        <div className="flex flex-col divide-y-[0.8px] divide-agap-line">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                <div className="min-w-0 flex-1">
                    <h3 className="text-[11px] font-bold leading-[16.5px] text-agap-ink">Access</h3>
                    <p className="pt-[3px] text-[10px] leading-[15px] text-agap-muted">
                        {is_self ? "You can't deactivate your own account." : status_help[status]}
                    </p>
                </div>
                <User_row_actions user_id={user_id} name={name} status={status} is_self={is_self} />
            </div>
            <Password_reset user_id={user_id} name={name} />
        </div>
    );
}

function Password_reset({ user_id, name }: { user_id: string; name: string }) {
    const [state, set_state] = useState<account_action_state>({});
    const [is_confirming, set_is_confirming] = useState(false);
    const [is_pending, start_transition] = useTransition();

    function reset() {
        start_transition(async () => {
            set_state(await reset_password_action(user_id));
            set_is_confirming(false);
        });
    }

    return (
        <div className="pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h3 className="text-[11px] font-bold leading-[16.5px] text-agap-ink">Reset password</h3>
                    <p className="pt-[3px] text-[10px] leading-[15px] text-agap-muted">
                        Replaces their password with a temporary one. Any waiting reset request for this account is cleared.
                    </p>
                </div>
                {is_confirming ? (
                    <div className="flex gap-2">
                        <button type="button" onClick={() => set_is_confirming(false)} className={`${admin_outline_button_class} ${row_button_padding}`}>
                            Cancel
                        </button>
                        <button type="button" disabled={is_pending} onClick={reset} className={`${admin_primary_button_class} ${row_button_padding}`}>
                            {is_pending ? "Resetting…" : "Confirm reset"}
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => set_is_confirming(true)}
                        aria-label={`Reset password for ${name}`}
                        className={`${admin_outline_button_class} ${row_button_padding}`}
                    >
                        Reset password
                    </button>
                )}
            </div>
            {state.temporary_password && (
                <div role="status" className="mt-3 rounded-[10px] bg-agap-50 p-3">
                    <p className="text-[10px] leading-[15px] text-agap-muted">
                        New temporary password for {name}. It is shown only once, so share it with them privately now.
                    </p>
                    <p className="mt-1.5 select-all font-mono text-sm font-semibold tracking-[1px] text-agap-ink">{state.temporary_password}</p>
                </div>
            )}
            {state.error && (
                <p role="alert" className="mt-2 text-[10px] leading-[15px] text-agap-danger">
                    {state.error}
                </p>
            )}
        </div>
    );
}
