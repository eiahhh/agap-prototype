"use client";

import { useActionState, useState } from "react";
import {
    deactivate_user_action,
    reactivate_user_action,
    reset_password_action,
    type account_action_state,
} from "@/app/dashboard/users/actions";
import { primary_button_class } from "@/components/auth/form_styles";
import type { user_status } from "@/lib/auth/demo_users";

const initial_state: account_action_state = {};

const secondary_button_class =
    "h-9 rounded-[10px] border-[0.8px] border-agap-line bg-white px-4 text-[11px] font-semibold text-agap-ink outline-none transition " +
    "hover:border-agap-700 focus-visible:ring-2 focus-visible:ring-agap-700/30 disabled:cursor-not-allowed disabled:opacity-70";

const danger_button_class =
    "h-9 rounded-[10px] border-[0.8px] border-red-300 bg-white px-4 text-[11px] font-semibold text-red-700 outline-none transition " +
    "hover:border-red-600 focus-visible:ring-2 focus-visible:ring-red-600/30 disabled:cursor-not-allowed disabled:opacity-70";

// Status and password controls for one account. Admins can't deactivate their own account.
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
        <div className="flex flex-col gap-4 rounded-[10px] border-[0.8px] border-agap-line bg-agap-field p-6">
            <Status_control user_id={user_id} name={name} status={status} is_self={is_self} />
            <hr className="border-agap-line" />
            <Password_reset user_id={user_id} name={name} />
        </div>
    );
}

function Status_control({ user_id, name, status, is_self }: { user_id: string; name: string; status: user_status; is_self: boolean }) {
    const is_active = status === "active";
    const [state, form_action, is_pending] = useActionState(
        (is_active ? deactivate_user_action : reactivate_user_action).bind(null, user_id),
        initial_state,
    );

    return (
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
                <h3 className="text-xs font-semibold text-agap-ink">{is_active ? "Deactivate account" : "Reactivate account"}</h3>
                <p className="mt-1 text-[11px] leading-[16.5px] text-agap-muted">
                    {is_self
                        ? "You can't deactivate your own account."
                        : is_active
                          ? "Signs them out and blocks sign-in. Their history stays in the records."
                          : "Lets them sign in again with their current password."}
                </p>
                <Result state={state} />
            </div>
            {!is_self && (
                <form action={form_action}>
                    <button
                        type="submit"
                        disabled={is_pending}
                        aria-label={`${is_active ? "Deactivate" : "Reactivate"} ${name}`}
                        className={is_active ? danger_button_class : secondary_button_class}
                    >
                        {is_pending ? "Saving…" : is_active ? "Deactivate" : "Reactivate"}
                    </button>
                </form>
            )}
        </div>
    );
}

function Password_reset({ user_id, name }: { user_id: string; name: string }) {
    const [state, form_action, is_pending] = useActionState(reset_password_action.bind(null, user_id), initial_state);
    const [is_confirming, set_is_confirming] = useState(false);

    return (
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
                <h3 className="text-xs font-semibold text-agap-ink">Reset password</h3>
                <p className="mt-1 text-[11px] leading-[16.5px] text-agap-muted">
                    Replaces their password with a temporary one. Any waiting reset request for this account is cleared.
                </p>
                {state.temporary_password && (
                    <div role="status" className="mt-3 rounded-[10px] bg-agap-100 p-3 text-xs text-agap-900">
                        <p>New temporary password for {name}. It is shown only once, so share it with them privately now.</p>
                        <p className="mt-2 select-all font-mono text-sm font-semibold tracking-[1px]">{state.temporary_password}</p>
                    </div>
                )}
                <Result state={state} />
            </div>
            {is_confirming ? (
                <form action={form_action} onSubmit={() => set_is_confirming(false)} className="flex gap-2">
                    <button type="button" onClick={() => set_is_confirming(false)} className={secondary_button_class}>
                        Cancel
                    </button>
                    <button type="submit" disabled={is_pending} className={`h-9 text-[11px] ${primary_button_class}`}>
                        Confirm reset
                    </button>
                </form>
            ) : (
                <button
                    type="button"
                    disabled={is_pending}
                    onClick={() => set_is_confirming(true)}
                    aria-label={`Reset password for ${name}`}
                    className={secondary_button_class}
                >
                    {is_pending ? "Resetting…" : "Reset password"}
                </button>
            )}
        </div>
    );
}

function Result({ state }: { state: account_action_state }) {
    if (state.error) {
        return (
            <p role="alert" className="mt-2 text-[11px] leading-[16.5px] text-red-700">
                {state.error}
            </p>
        );
    }
    if (state.notice) {
        return (
            <p role="status" className="mt-2 text-[11px] leading-[16.5px] text-agap-700">
                {state.notice}
            </p>
        );
    }
    return null;
}
