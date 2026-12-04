"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import {
    approve_user_action,
    deactivate_user_action,
    reactivate_user_action,
    type account_action_state,
} from "@/app/dashboard/users/actions";
import type { user_status } from "@/lib/auth/demo_users";
import {
    admin_danger_button_class,
    admin_outline_button_class,
    row_button_padding,
} from "./admin_styles";
import { Modal } from "./modal";
import { Toast } from "./toast";

// The one action a row offers for its status: Deactivate (after a confirm dialog), Activate, or Approve.
// Admins get no button on their own row, since they can't deactivate themselves.
export function User_row_actions({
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
    const [is_confirming, set_is_confirming] = useState(false);
    const [result, set_result] = useState<account_action_state | null>(null);
    const [is_pending, start_transition] = useTransition();

    function run(action: (user_id: string) => Promise<account_action_state>) {
        start_transition(async () => {
            set_result(await action(user_id));
            set_is_confirming(false);
        });
    }

    const message = result?.notice ?? result?.error;

    return (
        <>
            {status === "active" && !is_self && (
                <button
                    type="button"
                    onClick={() => set_is_confirming(true)}
                    aria-label={`Deactivate ${name}`}
                    className={`${admin_danger_button_class} ${row_button_padding}`}
                >
                    Deactivate
                </button>
            )}
            {status === "deactivated" && (
                <button
                    type="button"
                    disabled={is_pending}
                    onClick={() => run(reactivate_user_action)}
                    aria-label={`Activate ${name}`}
                    className={`${admin_outline_button_class} ${row_button_padding}`}
                >
                    Activate
                </button>
            )}
            {status === "pending" && (
                <button
                    type="button"
                    disabled={is_pending}
                    onClick={() => run(approve_user_action)}
                    aria-label={`Approve ${name}`}
                    className={`${admin_outline_button_class} ${row_button_padding}`}
                >
                    Approve
                </button>
            )}

            <Modal is_open={is_confirming} on_close={() => set_is_confirming(false)} labelled_by={`deactivate-${user_id}-heading`}>
                <div className="flex flex-col items-center text-center">
                    <div className="grid size-12 place-items-center rounded-full bg-agap-danger">
                        <Image src="/users/icon_warning.svg" alt="" width={18} height={18} />
                    </div>
                    <h2 id={`deactivate-${user_id}-heading`} className="pt-[15px] text-lg leading-[23.4px] text-agap-ink">
                        Deactivate {name}?
                    </h2>
                    <p className="pt-2 text-[10px] leading-4 text-agap-muted">
                        They will be signed out and unable to access AGAP until reactivated. Their records are kept.
                    </p>
                    <div className="flex justify-center gap-2.5 pt-5">
                        <button type="button" onClick={() => set_is_confirming(false)} className={admin_outline_button_class}>
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={is_pending}
                            onClick={() => run(deactivate_user_action)}
                            className={admin_danger_button_class}
                        >
                            {is_pending ? "Deactivating…" : "Deactivate"}
                        </button>
                    </div>
                </div>
            </Modal>

            {message && <Toast message={message} on_dismiss={() => set_result(null)} />}
        </>
    );
}
